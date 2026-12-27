<?php

namespace App\Models;

use App\Services\NumberingService;
use App\Traits\BelongsToCompany;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Party extends Model
{
    /**
     * What is still owed, as SQL over a parties row: opening balance, plus unpaid invoices/bills,
     * less unused returns, less advances not yet set against a document.
     */
    public const DUE_SQL = "
        (parties.opening_balance
        + (select coalesce(sum(case when d.type in ('invoice','bill') then d.total - d.settled else d.settled - d.total end), 0) from documents d
            where d.party_id = parties.id and d.type in ('invoice','bill','credit_note','debit_note') and d.status <> 'cancelled' and d.status <> 'rejected')
        - (select coalesce(sum(p.amount - (select coalesce(sum(a.amount), 0) from payment_allocations a where a.payment_id = p.id)), 0) from payments p
            where p.party_id = parties.id and p.status = 'posted'))
        ";

    public function due(): float
    {
        return round((float) self::whereKey($this->id)->selectRaw(self::DUE_SQL.' as due')->value('due'), 2);
    }

    use BelongsToCompany;

    protected $guarded = ['id', 'company_id', 'code'];

    /** Every new contact gets the next ID, however it is created. */
    protected static function booted(): void
    {
        static::creating(function (Party $party) {
            $party->code = app(NumberingService::class)->code($party->type, $party->type === 'supplier' ? 'VEN' : 'CUS');
        });
    }

    protected $casts = ['credit_limit' => 'float', 'opening_balance' => 'float', 'is_active' => 'boolean', 'payment_terms_days' => 'integer'];

    /** @return HasMany<Document, $this> */
    public function documents(): HasMany
    {
        return $this->hasMany(Document::class);
    }

    /** @return HasMany<Payment, $this> */
    public function payments(): HasMany
    {
        return $this->hasMany(Payment::class);
    }

    /** @return BelongsTo<PriceList, $this> */
    public function priceList(): BelongsTo
    {
        return $this->belongsTo(PriceList::class);
    }

    /** What is owed to a supplier adds up to purchase prices. */
    public static function hidesDues(string $type, User $user): bool
    {
        return $type === 'supplier' && ! $user->allows('costs.view');
    }
}
