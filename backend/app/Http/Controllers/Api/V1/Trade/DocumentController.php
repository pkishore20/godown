<?php

namespace App\Http\Controllers\Api\V1\Trade;

use App\Enums\DocType;
use App\Exceptions\RuleViolationException;
use App\Http\Controllers\Controller;
use App\Http\Requests\Trade\CancelDocumentRequest;
use App\Http\Requests\Trade\StoreDocumentRequest;
use App\Http\Requests\Trade\UpdateDocumentProgressRequest;
use App\Http\Resources\DocumentResource;
use App\Models\Document;
use App\Services\AuditService;
use App\Services\Documents\DocumentService;
use App\Services\Documents\PurchaseService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

class DocumentController extends Controller
{
    public function __construct(private DocumentService $service) {}

    public function index(Request $request)
    {
        $type = DocType::tryFrom((string) $request->query('type')) ?? abort(422, 'Unknown document type.');
        Gate::authorize('viewAny', [Document::class, $type]);

        return Document::with('party:id,name')->where('type', $type->value)
            ->when($request->query('status'), fn ($q, $s) => $q->where('status', $s))
            ->when($request->query('party_id'), fn ($q, $p) => $q->where('party_id', (int) $p))
            ->when($request->query('q'), fn ($q, $t) => $q->where(fn ($w) => $w->where('number', 'ilike', $this->like($t))
                ->orWhereHas('party', fn ($p) => $p->where('name', 'ilike', $this->like($t)))))
            ->orderByDesc('date')->orderByDesc('id')->paginate($this->perPage($request));
    }

    public function show(int $id)
    {
        $doc = Document::with('lines.item', 'lines.batch', 'party', 'warehouse', 'branch', 'source:id,type,number', 'children:id,source_id,type,number,status,total', 'allocations.document:id,number')->findOrFail($id);
        Gate::authorize('view', $doc);

        return new DocumentResource($doc);
    }

    public function store(StoreDocumentRequest $request)
    {
        $data = $request->validated();

        return response()->json($this->service->create($request->documentType(), $data), 201);
    }

    public function approve(int $id)
    {
        return $this->service->approve(Document::findOrFail($id));
    }

    public function reject(int $id, AuditService $audit)
    {
        $doc = Document::findOrFail($id);
        if ($doc->status !== 'pending_approval') {
            throw new RuleViolationException('This document is not waiting for approval.');
        }
        $this->service->cancel($doc, 'Rejected');
        $doc->refresh()->update(['status' => 'rejected']);
        $audit->log('rejected', "{$doc->number} rejected", 'document', $doc->id);

        return $doc;
    }

    public function cancel(CancelDocumentRequest $request, int $id)
    {
        $data = $request->validated();
        $doc = Document::findOrFail($id);
        Gate::authorize('update', $doc);

        return $this->service->cancel($doc, $data['reason']);
    }

    /** Pick & pack progress and quotation accept/decline; never changes money or stock. */
    public function progress(UpdateDocumentProgressRequest $request, int $id, AuditService $audit)
    {
        $data = $request->validated();
        $doc = Document::findOrFail($id);
        Gate::authorize('progress', $doc);
        abort_if(in_array($doc->status, ['cancelled', 'pending_approval', 'rejected'], true), 422, 'This document is closed to changes.');

        if (! empty($data['status'])) {
            Gate::authorize('update', $doc);
            abort_unless($doc->type === DocType::Quotation, 422, 'Only quotations can be accepted or declined.');
            $doc->status = $data['status'];
        }
        $doc->meta = array_merge($doc->meta ?? [], array_filter(array_intersect_key($data, ['picked' => 1, 'packed' => 1]), fn ($v) => $v !== null));
        $doc->save();
        $audit->log('updated', "{$doc->number} progress", 'document', $doc->id);

        return $doc;
    }

    /** Three-way match: bill against the order or receipt it came from. */
    public function match(int $id, PurchaseService $purchases)
    {
        $bill = Document::with('lines.item', 'source.lines', 'source.source.lines')->findOrFail($id);
        abort_unless($bill->type === DocType::Bill, 422, 'Matching applies to bills.');
        Gate::authorize('match', $bill);

        return $purchases->match($bill);
    }

    public function reorder(Request $request, PurchaseService $purchases)
    {
        return $purchases->reorder($request->user()->role->can('costs.view'));
    }
}
