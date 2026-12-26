<?php

namespace App\Services\Payments;

use App\Exceptions\RuleViolationException;
use App\Models\Collection;
use App\Models\Document;
use App\Models\PaymentLink;
use Illuminate\Support\Facades\DB;

/** Records money seen by the bank/gateway and matches it to invoices. */
class CollectionService
{
    /** Every company signs its webhook calls with its own secret. */
    public static function webhookSecret(int $companyId): string
    {
        return hash_hmac('sha256', "company:{$companyId}", (string) config('services.collections.secret'));
    }

    public function __construct(private PaymentService $payments) {}

    /** Idempotent on reference: replaying the same bank line or webhook changes nothing. */
    public function receive(string $reference, float $amount, string $date, ?string $narration): Collection
    {
        return DB::transaction(function () use ($reference, $amount, $date, $narration) {
            if ($existing = Collection::where('reference', $reference)->first()) {
                return $existing;
            }
            $row = Collection::create(['reference' => $reference, 'amount' => round($amount, 2), 'date' => $date, 'narration' => $narration]);
            if ($doc = $this->find($row)) {
                $this->match($row, $doc);
            }

            return $row->refresh();
        });
    }

    public function match(Collection $row, Document $doc): Collection
    {
        return DB::transaction(function () use ($row, $doc) {
            $row = Collection::whereKey($row->id)->lockForUpdate()->firstOrFail();
            if ($row->status === 'matched') {
                throw new RuleViolationException('This receipt is already matched.');
            }
            if ($doc->type->value !== 'invoice' || ! $doc->party_id || $doc->balance <= 0) {
                throw new RuleViolationException('Choose an unpaid invoice with a customer.');
            }
            $payment = $this->payments->record('in', [
                'party_id' => $doc->party_id, 'amount' => $row->amount, 'method' => 'bank', 'date' => $row->date->toDateString(), 'reference' => $row->reference,
                'allocations' => [['document_id' => $doc->id, 'amount' => min($row->amount, $doc->balance)]],
            ]);
            $row->update(['status' => 'matched', 'payment_id' => $payment->id]);
            PaymentLink::where('document_id', $doc->id)->where('status', 'open')->update(['status' => $doc->refresh()->balance <= 0 ? 'paid' : 'open']);

            return $row;
        });
    }

    /** Match only when exactly one unpaid invoice is named in the text; never guess on amount alone. */
    private function find(Collection $row): ?Document
    {
        $text = strtoupper($row->reference.' '.$row->narration);
        $open = Document::where('type', 'invoice')->where('status', '!=', 'cancelled')->whereNotNull('party_id')->whereColumn('settled', '<', 'total')->get();
        $links = PaymentLink::where('status', 'open')->get()->groupBy('document_id');
        $hits = $open->filter(function ($d) use ($text, $links) {
            if (preg_match('~(?<![A-Z0-9])'.preg_quote(strtoupper($d->number), '~').'(?![0-9])~', $text)) {
                return true;
            }

            return $links->get($d->id)?->contains(fn ($l) => str_contains($text, strtoupper(substr($l->token, 0, 12)))) ?? false;
        });

        return $hits->count() === 1 ? $hits->first() : null;
    }
}
