<?php

namespace App\Services;

use App\Support\Tenant;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/** Gap-free, race-free document numbers per company, type and Indian financial year. */
class NumberingService
{
    public function __construct(private Tenant $tenant) {}

    public function next(string $type, string $prefix, Carbon|string|null $date = null): string
    {
        $date = Carbon::parse($date ?? now());
        $start = $date->month >= 4 ? $date->year : $date->year - 1;
        $fy = sprintf('%02d%02d', $start % 100, ($start + 1) % 100);

        return sprintf('%s/%s/%04d', $prefix, $fy, $this->take($type, $fy));
    }

    /** A customer or vendor ID. It runs on across financial years. */
    public function code(string $type, string $prefix): string
    {
        return sprintf('%s-%04d', $prefix, $this->take("code_{$type}", 'all'));
    }

    private function take(string $type, string $fy): int
    {
        $key = ['company_id' => $this->tenant->id(), 'type' => $type, 'fy' => $fy];

        // The upsert locks the row until commit, so the read below sees only our own increment.
        return DB::transaction(function () use ($key) {
            DB::table('number_sequences')->upsert([$key + ['next' => 2]], array_keys($key), ['next' => DB::raw('number_sequences.next + 1')]);

            return DB::table('number_sequences')->where($key)->value('next') - 1;
        });
    }
}
