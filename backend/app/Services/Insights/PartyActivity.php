<?php

namespace App\Services\Insights;

use App\Models\ActivityLog;
use App\Models\Document;
use App\Models\Expense;
use App\Models\Party;
use App\Models\Payment;
use App\Models\User;
use Closure;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Gate;

/**
 * Everything recorded about one customer or vendor: their own details, papers, payments and expenses.
 * Titles are written from the records, not copied from the log, so each viewer only sees what they may.
 */
class PartyActivity
{
    /** @return list<array{id: int, at: string, title: string, detail: ?string, link: ?string, by: string, changes?: list<array{field: string, old: ?string, new: ?string}>}> */
    public function for(Party $party, User $user): array
    {
        $kind = $party->type === 'customer' ? 'Customer' : 'Vendor';
        $money = ! Party::hidesDues($party->type, $user);
        $direction = $party->type === 'customer' ? 'in' : 'out';

        $documents = $party->documents()->get()->keyBy('id');
        $payments = Gate::forUser($user)->allows('viewAny', [Payment::class, $direction]) ? $party->payments()->get()->keyBy('id') : collect();
        // Expenses name their vendor in free text.
        $expenses = $party->type === 'supplier' && $user->allows('accounts.view')
            ? Expense::whereRaw('lower(vendor) = ?', [mb_strtolower($party->name)])->get()->keyBy('id')
            : collect();

        $logs = $this->logs(fn ($w) => $w
            ->where(fn ($q) => $q->where('subject_type', 'party')->where('subject_id', $party->id))
            // A cancelled payment already has its own entry here.
            ->orWhere(fn ($q) => $q->where('subject_type', 'document')->whereIn('subject_id', $documents->keys())->where('action', '!=', 'payment_cancelled'))
            ->orWhere(fn ($q) => $q->where('subject_type', 'payment')->whereIn('subject_id', $payments->keys()))
            ->orWhere(fn ($q) => $q->where('subject_type', 'expense')->whereIn('subject_id', $expenses->keys())));

        $entries = $logs->map(fn (ActivityLog $log) => $this->entry($log, $kind, $money, $documents, $payments, $expenses, $money ? [] : ['opening_balance']));

        // Imported and older records have no "added" entry of their own.
        if ($entries->count() < 200 && ! $logs->contains(fn (ActivityLog $l) => $l->subject_type === 'party' && $l->action === 'created')) {
            $entries->push(['id' => 0, 'at' => $party->created_at->toIso8601String(), 'title' => "{$kind} added", 'detail' => null, 'link' => null, 'by' => 'Not recorded']);
        }

        return $entries->values()->all();
    }

    /**
     * One bill, order or invoice: what happened to it, the papers raised from it and its payments.
     *
     * @return list<array{id: int, at: string, title: string, detail: ?string, link: ?string, by: string, changes?: list<array{field: string, old: ?string, new: ?string}>}>
     */
    public function document(Document $doc, User $user): array
    {
        $money = $doc->type->isSale() || $user->allows('costs.view');
        $children = $doc->children()->get()->filter(fn (Document $c) => Gate::forUser($user)->allows('view', $c));
        $documents = $children->keyBy('id')->put($doc->id, $doc);
        $direction = $doc->type->module() === 'sales' ? 'in' : 'out';
        $payments = $money && Gate::forUser($user)->allows('viewAny', [Payment::class, $direction])
            ? Payment::whereIn('id', $doc->allocations()->pluck('payment_id'))->get()->keyBy('id')
            : collect();

        $logs = $this->logs(fn ($w) => $w
            ->where(fn ($q) => $q->where('subject_type', 'document')->where('subject_id', $doc->id))
            ->orWhere(fn ($q) => $q->where('subject_type', 'document')->whereIn('subject_id', $children->modelKeys())->where('action', 'created'))
            ->orWhere(fn ($q) => $q->where('subject_type', 'payment')->whereIn('subject_id', $payments->keys())));

        return $logs->map(function (ActivityLog $log) use ($doc, $money, $documents, $payments) {
            if ($log->action === 'payment_cancelled' && ! $money) {
                return null;
            }
            $entry = $this->entry($log, '', $money, $documents, $payments, collect());
            // The page being looked at needs no link to itself.
            if ($log->subject_type === 'document' && $log->subject_id === $doc->id) {
                $entry['link'] = null;
            }

            return $entry;
        })->filter()->values()->all();
    }

    private function logs(Closure $which): Collection
    {
        return ActivityLog::with('user.customRole')->where($which)->orderByDesc('id')->limit(200)->get();
    }

    /** @return array{id: int, at: string, title: string, detail: ?string, link: ?string, by: string, changes?: list<array{field: string, old: ?string, new: ?string}>} */
    private function entry(ActivityLog $log, string $kind, bool $money, Collection $documents, Collection $payments, Collection $expenses, array $hide = []): array
    {
        $detail = $link = null;
        if ($log->subject_type === 'document') {
            /** @var Document $doc */
            $doc = $documents[$log->subject_id];
            $name = ucfirst(str_replace('_', ' ', $doc->type->value))." {$doc->number}";
            $title = match ($log->action) {
                'updated' => "{$name} progress updated",
                'payment_cancelled' => $log->summary,
                default => "{$name} {$log->action}",
            };
            $detail = $money && $log->action === 'created' ? 'Amount ₹'.number_format($doc->total, 2) : null;
            if ($money && $log->action === 'cancelled') {
                $detail = trim(str_replace("{$doc->number}:", '', $log->summary));
            }
            $link = "/{$doc->type->module()}/{$doc->type->value}/{$doc->id}";
        } elseif ($log->subject_type === 'payment') {
            $payment = $payments[$log->subject_id];
            $title = "Payment {$payment->number} ".($log->action === 'cancelled' ? 'cancelled' : ($payment->direction === 'in' ? 'received' : 'made'));
            $detail = $money ? 'Amount ₹'.number_format($payment->amount, 2)." by {$payment->method}" : null;
            // The payments screen of that side, already searched to this one.
            $link = ($payment->direction === 'in' ? '/sales' : '/purchases').'/payments?q='.urlencode($payment->number);
        } elseif ($log->subject_type === 'expense') {
            $expense = $expenses[$log->subject_id];
            $title = "Expense {$log->action}: {$expense->category}";
            // The amount as it stood then, which the log summary ends with.
            $detail = 'Amount ₹'.number_format((float) (preg_match('/[\d.]+$/', $log->summary, $m) ? $m[0] : $expense->amount), 2);
            $link = '/accounts/expenses';
        } else {
            $title = match ($log->action) {
                'created' => "{$kind} added",
                'updated' => "{$kind} details updated",
                default => 'Expense deleted',
            };
        }

        return ['id' => $log->id, 'at' => $log->created_at->toIso8601String(), 'title' => $title, 'detail' => $detail, 'link' => $link, 'by' => $this->who($log->user),
            'changes' => $log->subject_type === 'party' ? $log->changesWithout($hide) : []];
    }

    private function who(?User $user): string
    {
        return $user ? "{$user->name} (".($user->customRole->name ?? ucfirst($user->role->value)).')' : 'System';
    }
}
