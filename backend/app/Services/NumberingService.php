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

        $row = DB::selectOne(
            'INSERT INTO number_sequences (company_id, type, fy, next) VALUES (?, ?, ?, 2)
             ON CONFLICT (company_id, type, fy) DO UPDATE SET next = number_sequences.next + 1
             RETURNING next - 1 AS n',
            [$this->tenant->id(), $type, $fy]
        );

        return sprintf('%s/%s/%04d', $prefix, $fy, $row->n);
    }
}
