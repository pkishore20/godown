<?php

namespace App\Models;

use App\Traits\BelongsToCompany;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ActivityLog extends Model
{
    use BelongsToCompany;

    protected $guarded = ['id', 'company_id'];

    public const UPDATED_AT = null;

    protected $casts = ['field_changes' => 'array'];

    /**
     * The recorded changes without the fields this viewer may not see.
     *
     * @param  list<string>  $hide  field keys
     * @return list<array{field: string, old: ?string, new: ?string}>
     */
    public function changesWithout(array $hide = []): array
    {
        return collect($this->field_changes ?? [])
            ->reject(fn (array $c) => in_array($c['key'] ?? '', $hide, true))
            ->map(fn (array $c) => ['field' => $c['field'], 'old' => $c['old'], 'new' => $c['new']])
            ->values()->all();
    }

    /** @return BelongsTo<User, $this> */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
