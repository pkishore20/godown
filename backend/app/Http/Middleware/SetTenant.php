<?php

namespace App\Http\Middleware;

use App\Support\Tenant;
use Closure;
use Illuminate\Http\Request;

class SetTenant
{
    public function __construct(private Tenant $tenant) {}

    public function handle(Request $request, Closure $next)
    {
        $user = $request->user();
        abort_unless($user?->is_active, 401, 'This account is disabled.');
        $this->tenant->companyId = $user->company_id;

        return $next($request);
    }
}
