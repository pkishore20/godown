<?php

namespace App\Models;

use App\Enums\DocType;
use App\Traits\BelongsToCompany;
use App\Traits\HidesCosts;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** @property int $company_id */
class Document extends Model
{
    use BelongsToCompany, HidesCosts;

    protected $guarded = ['id', 'company_id'];

    protected $casts = ['type' => DocType::class, 'date' => 'date:Y-m-d', 'due_date' => 'date:Y-m-d', 'meta' => 'array', 'subtotal' => 'float', 'discount' => 'float', 'taxable' => 'float', 'cgst' => 'float', 'sgst' => 'float', 'igst' => 'float', 'shipping' => 'float', 'round_off' => 'float', 'total' => 'float', 'settled' => 'float'];

    protected $appends = ['balance'];

    /** @return HasMany<DocumentLine, $this> */
    public function lines(): HasMany
    {
        return $this->hasMany(DocumentLine::class)->orderBy('id');
    }

    /** @return BelongsTo<Party, $this> */
    public function party(): BelongsTo
    {
        return $this->belongsTo(Party::class);
    }

    /** @return BelongsTo<Warehouse, $this> */
    public function warehouse(): BelongsTo
    {
        return $this->belongsTo(Warehouse::class);
    }

    /** @return BelongsTo<Branch, $this> */
    public function branch(): BelongsTo
    {
        return $this->belongsTo(Branch::class);
    }

    /** @return BelongsTo<Document, $this> */
    public function source(): BelongsTo
    {
        return $this->belongsTo(Document::class, 'source_id');
    }

    /** @return HasMany<Document, $this> */
    public function children(): HasMany
    {
        return $this->hasMany(Document::class, 'source_id');
    }

    /** @return HasMany<PaymentAllocation, $this> */
    public function allocations(): HasMany
    {
        return $this->hasMany(PaymentAllocation::class);
    }

    public function getBalanceAttribute(): float
    {
        return $this->status === 'cancelled' ? 0.0 : round(($this->total ?? 0) - ($this->settled ?? 0), 2);
    }

    protected function costAttributes(): array
    {
        // Partial selects may not load the type at all.
        return isset($this->attributes['type']) && ! $this->type->isSale() ? ['subtotal', 'discount', 'taxable', 'cgst', 'sgst', 'igst', 'shipping', 'round_off', 'total', 'settled', 'balance'] : [];
    }
}
