<?php

namespace App\Http\Controllers\Api\V1\Trade;

use App\Enums\DocType;
use App\Exceptions\RuleViolation;
use App\Http\Controllers\Controller;
use App\Models\Document;
use App\Models\Item;
use App\Services\Audit;
use App\Services\Documents\DocumentService;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class DocumentController extends Controller
{
    public function __construct(private DocumentService $service) {}

    public function index(Request $request)
    {
        $type = DocType::tryFrom((string) $request->query('type')) ?? abort(422, 'Unknown document type.');
        $this->allow($request, $type, 'view');

        return Document::with('party:id,name')->where('type', $type->value)
            ->when($request->query('status'), fn ($q, $s) => $q->where('status', $s))
            ->when($request->query('party_id'), fn ($q, $p) => $q->where('party_id', (int) $p))
            ->when($request->query('q'), fn ($q, $t) => $q->where(fn ($w) => $w->where('number', 'ilike', $this->like($t))
                ->orWhereHas('party', fn ($p) => $p->where('name', 'ilike', $this->like($t)))))
            ->orderByDesc('date')->orderByDesc('id')->paginate($this->perPage($request));
    }

    public function show(Request $request, int $id)
    {
        $doc = Document::with('lines.item', 'lines.batch', 'party', 'warehouse', 'branch', 'source:id,type,number', 'children:id,source_id,type,number,status,total', 'allocations.document:id,number')->findOrFail($id);
        $this->allow($request, $doc->type, 'view');
        // A purchase paper shows other roles what to receive, not what it cost.
        $moneyHidden = ! $doc->type->isSale() && ! $request->user()->role->can('costs.view');
        if ($moneyHidden) {
            $doc->lines->makeHidden(['price', 'discount_pct', 'taxable', 'tax_amount', 'total']);
            $doc->unsetRelation('allocations');
        }
        $payments = $moneyHidden ? [] : \DB::table('payment_allocations as a')->join('payments as p', 'p.id', '=', 'a.payment_id')
            ->where('a.document_id', $doc->id)->get(['p.number', 'p.date', 'p.method', 'a.amount']);

        return $doc->toArray() + ['payments' => $payments];
    }

    public function store(Request $request)
    {
        $type = DocType::tryFrom(is_string($raw = $request->input('type')) ? $raw : '') ?? abort(422, 'Unknown document type.');
        $this->allow($request, $type, 'edit');

        $data = $request->validate([
            'warehouse_id' => 'required|integer',
            'party_id' => 'nullable|integer',
            'source_id' => 'nullable|integer',
            'date' => 'nullable|date|after:2000-01-01|before:+1 year',
            'due_date' => 'nullable|date',
            'party_ref' => 'nullable|string|max:60',
            'place_of_supply' => 'nullable|digits:2',
            'notes' => 'nullable|string|max:1000',
            'payment_method' => 'nullable|in:cash,upi,bank,card,cheque',
            'lines' => 'required|array|min:1|max:200',
            'lines.*.item_id' => 'required|integer',
            'lines.*.source_line_id' => 'nullable|integer',
            'lines.*.batch_id' => 'nullable|integer',
            'lines.*.batch_no' => 'nullable|string|max:40',
            'lines.*.expiry_date' => 'nullable|date',
            'lines.*.qty' => 'required|numeric|min:0.001|max:9999999',
            'lines.*.unit' => 'nullable|string|max:15',
            'lines.*.price' => 'nullable|numeric|min:0|max:99999999',
            'lines.*.discount_pct' => 'nullable|numeric|min:0|max:100',
            'lines.*.tax_rate' => 'nullable|numeric|min:0|max:50',
            'lines.*.description' => 'nullable|string|max:255',
        ]);

        return response()->json($this->service->create($type, $data), 201);
    }

    public function approve(Request $request, int $id)
    {
        return $this->service->approve(Document::findOrFail($id));
    }

    public function reject(Request $request, int $id, Audit $audit)
    {
        $doc = Document::findOrFail($id);
        if ($doc->status !== 'pending_approval') {
            throw new RuleViolation('This document is not waiting for approval.');
        }
        $this->service->cancel($doc, 'Rejected');
        $doc->refresh()->update(['status' => 'rejected']);
        $audit->log('rejected', "{$doc->number} rejected", 'document', $doc->id);

        return $doc;
    }

    public function cancel(Request $request, int $id)
    {
        $data = $request->validate(['reason' => 'required|string|max:255']);
        $doc = Document::findOrFail($id);
        $this->allow($request, $doc->type, 'edit');

        return $this->service->cancel($doc, $data['reason']);
    }

    /** Pick & pack progress and quotation accept/decline; never changes money or stock. */
    public function progress(Request $request, int $id, Audit $audit)
    {
        $data = $request->validate([
            'status' => ['nullable', Rule::in(['accepted', 'declined'])],
            'picked' => 'nullable|array|max:200',
            'picked.*' => 'numeric|min:0',
            'packed' => 'nullable|boolean',
        ]);
        $doc = Document::findOrFail($id);
        $this->allow($request, $doc->type, $request->user()->role->can('stock.edit') ? 'view' : 'edit');
        abort_if(in_array($doc->status, ['cancelled', 'pending_approval', 'rejected'], true), 422, 'This document is closed to changes.');

        if (! empty($data['status'])) {
            $this->allow($request, $doc->type, 'edit');
            abort_unless($doc->type === DocType::Quotation, 422, 'Only quotations can be accepted or declined.');
            $doc->status = $data['status'];
        }
        $doc->meta = array_merge($doc->meta ?? [], array_filter(array_intersect_key($data, ['picked' => 1, 'packed' => 1]), fn ($v) => $v !== null));
        $doc->save();
        $audit->log('updated', "{$doc->number} progress", 'document', $doc->id);

        return $doc;
    }

    /** Three-way match: bill against the order or receipt it came from. */
    public function match(Request $request, int $id)
    {
        $bill = Document::with('lines.item', 'source.lines', 'source.source.lines')->findOrFail($id);
        abort_unless($bill->type === DocType::Bill, 422, 'Matching applies to bills.');
        $this->allow($request, $bill->type, 'view');
        abort_unless($request->user()->role->can('costs.view'), 403, 'Your role does not allow this.');

        return $bill->lines->map(function ($line) use ($bill) {
            $src = $bill->source?->lines->firstWhere('id', $line->source_line_id);
            $order = $bill->source?->type === DocType::GoodsReceipt
                ? $bill->source->source?->lines->firstWhere('id', $src?->source_line_id)
                : $src;
            $received = $bill->source?->type === DocType::GoodsReceipt ? $src?->qty : null;
            $priceDiff = $order ? round($line->price - $order->price, 2) : 0;

            return [
                'item' => $line->item->name, 'billed_qty' => $line->qty, 'billed_price' => $line->price,
                'ordered_qty' => $order?->qty, 'ordered_price' => $order?->price, 'received_qty' => $received,
                'price_diff' => $priceDiff,
                'ok' => $bill->source !== null && abs($priceDiff) < 0.01 && ($received === null || $line->qty <= $received),
            ];
        });
    }

    /** Items at or below reorder level, net of what is already on order. */
    public function reorder(Request $request)
    {
        $costs = $request->user()->role->can('costs.view');

        return Item::where('is_active', true)->where('reorder_level', '>', 0)
            ->select('items.*')
            ->selectRaw('(select coalesce(sum(qty),0) from stock_balances b where b.item_id = items.id) as on_hand')
            ->selectRaw("(select coalesce(sum((l.qty - l.fulfilled_qty) * l.unit_factor),0) from document_lines l join documents d on d.id = l.document_id where l.item_id = items.id and d.type = 'purchase_order' and d.status in ('confirmed','partial','pending_approval')) as on_order")
            ->get()
            ->filter(fn ($i) => $i->on_hand + $i->on_order <= $i->reorder_level)
            ->map(fn ($i) => [
                'item_id' => $i->id, 'sku' => $i->sku, 'name' => $i->name, 'unit' => $i->unit, 'on_hand' => (float) $i->on_hand, 'on_order' => (float) $i->on_order,
                'reorder_level' => $i->reorder_level, 'suggested' => max($i->reorder_qty, $i->reorder_level - $i->on_hand - $i->on_order, 1), 'price' => $costs ? $i->purchase_price : null,
            ])->values();
    }

    private function allow(Request $request, DocType $type, string $ability): void
    {
        abort_unless($request->user()->role->can($type->module().'.'.$ability), 403, 'Your role does not allow this.');
    }
}
