<?php

namespace App\Services\Insights;

use App\Models\ActivityLog;
use App\Models\DismissedNotification;
use App\Models\Document;
use App\Models\Expense;
use App\Models\Item;
use App\Models\Party;
use App\Models\Payment;
use App\Models\StockOrder;
use App\Models\User;
use Illuminate\Support\Facades\Gate;

/**
 * What one user should hear about: papers waiting for approval, what others did this week and what
 * the books suggest. Nothing is stored except what the user deleted, so rights always apply as they are now.
 * Titles are written from the records, not copied from the log, which may carry amounts.
 */
class NotificationService
{
    private const DAYS = 7;

    public function __construct(private InsightService $insights) {}

    /** @return list<array{key: string, title: string, at: ?string, link: string}> */
    public function for(User $user): array
    {
        $alerts = $this->alerts($user);
        $all = [...$this->approvals($user), ...$this->activity($user), ...$alerts];

        // An alert that has gone away is forgotten, so it is announced again if it comes back.
        DismissedNotification::where('user_id', $user->id)->where('key', 'like', 'alert:%')
            ->whereNotIn('key', array_column($alerts, 'key'))->delete();
        DismissedNotification::where('user_id', $user->id)->where('key', 'not like', 'alert:%')
            ->where('created_at', '<', now()->subDays(60))->delete();
        $gone = DismissedNotification::where('user_id', $user->id)->pluck('key')->flip();

        return array_values(array_filter($all, fn ($n) => ! $gone->has($n['key'])));
    }

    /** @param list<string> $keys */
    public function dismiss(User $user, array $keys): void
    {
        DismissedNotification::insertOrIgnore(array_map(
            fn (string $key) => ['company_id' => $user->company_id, 'user_id' => $user->id, 'key' => $key, 'created_at' => now()],
            $keys,
        ));
    }

    private function alerts(User $user): array
    {
        return array_map(
            fn ($d) => ['key' => "alert:{$d['key']}", 'title' => $d['title'], 'at' => null, 'link' => $d['link']],
            $this->insights->visibleTo($user, $this->insights->decisions()),
        );
    }

    private function approvals(User $user): array
    {
        if (! $user->allows('approve')) {
            return [];
        }

        return Document::where('status', 'pending_approval')->orderByDesc('id')->limit(50)->get()
            ->filter(fn (Document $d) => Gate::forUser($user)->allows('view', $d))
            ->map(fn (Document $d) => [
                'key' => "approve:{$d->id}", 'title' => "{$d->number} is waiting for your approval",
                'at' => $d->created_at->toIso8601String(), 'link' => $this->documentLink($d),
            ])->values()->all();
    }

    private function activity(User $user): array
    {
        $logs = ActivityLog::with('user:id,name')
            ->where('created_at', '>=', now()->subDays(self::DAYS))
            ->where('user_id', '!=', $user->id)
            ->whereIn('subject_type', ['document', 'payment', 'expense', 'stock_order', 'party', 'item'])
            // Progress ticks are noise; a cancelled payment already has its own entry.
            ->where(fn ($w) => $w->where('subject_type', '!=', 'document')->orWhereNotIn('action', ['updated', 'payment_cancelled']))
            ->orderByDesc('id')->limit(200)->get();

        $ids = fn (string $type) => $logs->where('subject_type', $type)->pluck('subject_id')->unique()->values();
        $records = [
            'document' => Document::whereIn('id', $ids('document'))->get()->keyBy('id'),
            'payment' => Payment::whereIn('id', $ids('payment'))->get()->keyBy('id'),
            'expense' => Expense::whereIn('id', $ids('expense'))->get()->keyBy('id'),
            'stock_order' => StockOrder::whereIn('id', $ids('stock_order'))->get()->keyBy('id'),
            'party' => Party::whereIn('id', $ids('party'))->get()->keyBy('id'),
            'item' => Item::whereIn('id', $ids('item'))->get()->keyBy('id'),
        ];

        $out = [];
        foreach ($logs as $log) {
            $record = $records[$log->subject_type]->get($log->subject_id);
            $what = $this->describe($user, $log, $record);
            if ($what) {
                [$text, $link] = $what;
                $out[] = [
                    'key' => "log:{$log->id}", 'title' => ($log->user->name ?? 'Someone')." {$text}",
                    'at' => $log->created_at->toIso8601String(), 'link' => $link,
                ];
            }
        }

        return $out;
    }

    /** @return array{string, string}|null what happened and where to look, or null when this user may not know */
    private function describe(User $user, ActivityLog $log, mixed $record): ?array
    {
        $verb = in_array($log->action, ['created', 'updated', 'cancelled', 'approved', 'rejected', 'deleted'], true) ? $log->action : 'recorded';

        // A deleted expense has no record left to read.
        if ($log->subject_type === 'expense') {
            return $user->allows('accounts.view') ? ["{$verb} an expense".($record ? " ({$record->category})" : ''), '/accounts/expenses'] : null;
        }
        if (! $record) {
            return null;
        }
        if ($record instanceof Document) {
            $name = strtolower(str_replace('_', ' ', $record->type->value));

            return Gate::forUser($user)->allows('view', $record) ? ["{$verb} {$name} {$record->number}", $this->documentLink($record)] : null;
        }
        if ($record instanceof Payment) {
            $page = $record->direction === 'in' ? '/sales/payments' : '/purchases/payments';

            return Gate::forUser($user)->allows('viewAny', [Payment::class, $record->direction]) ? ["{$verb} payment {$record->number}", $page] : null;
        }
        if ($record instanceof StockOrder) {
            $type = $record->type;
            $page = ['count' => '/stock/counts', 'opening' => '/stock/opening'][$type] ?? '/stock/transfers';

            return $user->allows('stock.view') ? ["posted stock {$type} {$record->number}", $page] : null;
        }
        if ($record instanceof Party) {
            [$module, $folder, $kind] = $record->type === 'customer' ? ['sales', 'customers', 'customer'] : ['purchases', 'vendors', 'vendor'];

            return $user->allows("{$module}.view") ? ["{$verb} {$kind} {$record->name}", "/directory/{$folder}/{$record->id}"] : null;
        }

        return $user->allows('items.view') ? ["{$verb} item {$record->name}", "/items/{$record->id}"] : null;
    }

    private function documentLink(Document $doc): string
    {
        return "/{$doc->type->module()}/{$doc->type->value}/{$doc->id}";
    }
}
