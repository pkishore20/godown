<?php

namespace App\Http\Controllers;

use App\Support\Tenant;
use Illuminate\Http\Request;

abstract class Controller
{
    protected function companyId(): int
    {
        return app(Tenant::class)->id();
    }

    protected function perPage(Request $request): int
    {
        return min(max((int) $request->query('per_page', 50), 1), 500);
    }

    /** Case-insensitive "contains" with wildcards escaped. */
    protected function like(string $term): string
    {
        return '%'.addcslashes($term, '%_\\').'%';
    }
}
