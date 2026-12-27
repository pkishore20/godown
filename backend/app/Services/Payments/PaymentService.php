<?php

namespace App\Services\Payments;

use App\Enums\DocType;
use App\Exceptions\RuleViolationException;
use App\Models\Collection;
use App\Models\Document;
use App\Models\Party;
use App\Models\Payment;
use App\Services\AuditService;
use App\Services\Documents\DocumentService;
use App\Services\NumberingService;
use Illuminate\Support\Facades\DB;

class PaymentService
{
    public function __construct(private NumberingService $numbering, private AuditService $audit) {}

    /** @param array{party_id?:int|null,amount:float,method:string,date?:string,reference?:string,notes?:string,allocations?:list<array{document_id:int,amount:float}>} $data */
    public function record(string $direction, array $data): Payment
    {
        return DB::transaction(function () use ($direction, $data) {
            // No party means a walk-in counter sale: it must name exactly which bill it pays.
            $party = isset($data['party_id']) ? Party::findOrFail($data['party_id']) : null;
            $type = $direction === 'in' ? DocType::Invoice : DocType::Bill;
            if (! $party && ($direction !== 'in' || empty($data['allocations']))) {
                throw new RuleViolationException("Choose a {$type->partyType()}.");
            }
            if ($party && $party->type !== $type->partyType()) {
                throw new RuleViolationException("Choose a {$type->partyType()}.");
            }
            $amount = round((float) $data['amount'], 2);
            $date = $data['date'] ?? now()->toDateString();

            $payment = Payment::create([
                'party_id' => $party?->id, 'direction' => $direction,
                'number' => $this->numbering->next("payment_{$direction}", $direction === 'in' ? 'RCPT' : 'PAY', $date),
                'date' => $date, 'amount' => $amount, 'method' => $data['method'],
                'reference' => $data['reference'] ?? null, 'notes' => $data['notes'] ?? null, 'created_by' => auth()->id(),
            ]);

            // Without explicit allocations, settle the oldest dues first.
            $allocations = $data['allocations'] ?? $this->autoAllocate($party->id, $type, $amount);
            $used = 0;
            foreach ($allocations as $a) {
                $doc = Document::whereKey($a['document_id'])->lockForUpdate()->firstOrFail();
                $value = round((float) $a['amount'], 2);
                if ($doc->type !== $type || $doc->party_id !== $party?->id || $doc->status === 'cancelled') {
                    throw new RuleViolationException("{$doc->number} cannot take this payment.");
                }
                if ($value <= 0 || $value > $doc->balance + 0.001) {
                    throw new RuleViolationException("{$doc->number} only has {$doc->balance} due.");
                }
                $payment->allocations()->create(['document_id' => $doc->id, 'amount' => $value]);
                $doc->settled = round($doc->settled + $value, 2);
                $doc->status = DocumentService::paymentStatus($doc);
                $doc->save();
                $used += $value;
            }
            if ($used > $amount + 0.001) {
                throw new RuleViolationException('Allocations exceed the payment amount.');
            }

            $this->audit->log('payment', "{$payment->number} {$amount} ".($direction === 'in' ? 'from' : 'to').' '.($party->name ?? 'walk-in'), 'payment', $payment->id);

            return $payment->load('allocations.document', 'party');
        });
    }

    /** Cash handed back to a walk-in customer for returned goods. */
    public function refundWalkIn(Document $note): Payment
    {
        return Payment::create([
            'direction' => 'out', 'number' => $this->numbering->next('payment_out', 'PAY', $note->date),
            'date' => $note->date, 'amount' => $note->total, 'method' => 'cash', 'reference' => $note->number, 'created_by' => auth()->id(),
        ]);
    }

    public function cancel(Payment $payment): Payment
    {
        return DB::transaction(function () use ($payment) {
            $payment = Payment::whereKey($payment->id)->lockForUpdate()->firstOrFail();
            if ($payment->status === 'cancelled') {
                throw new RuleViolationException('Already cancelled.');
            }
            foreach ($payment->allocations as $a) {
                $doc = Document::whereKey($a->document_id)->lockForUpdate()->firstOrFail();
                $doc->settled = round($doc->settled - $a->amount, 2);
                $doc->status = DocumentService::paymentStatus($doc);
                $doc->save();
                $a->delete();
                // The allocation is gone, so the bill or invoice keeps its own note of it.
                $this->audit->log('payment_cancelled', "Payment {$payment->number} cancelled", 'document', $doc->id);
            }
            $payment->update(['status' => 'cancelled']);
            // The bank line is free to be matched again.
            Collection::where('payment_id', $payment->id)->update(['payment_id' => null, 'status' => 'unmatched']);
            $this->audit->log('cancelled', "Payment {$payment->number} cancelled", 'payment', $payment->id);

            return $payment;
        });
    }

    private function autoAllocate(int $partyId, DocType $type, float $amount): array
    {
        $out = [];
        $open = Document::where('party_id', $partyId)->where('type', $type->value)->where('status', '!=', 'cancelled')
            ->whereColumn('settled', '<', 'total')->orderBy('date')->orderBy('id')->get();
        foreach ($open as $doc) {
            if ($amount <= 0) {
                break;
            }
            $take = min($amount, $doc->balance);
            $out[] = ['document_id' => $doc->id, 'amount' => $take];
            $amount = round($amount - $take, 2);
        }

        return $out;
    }
}
