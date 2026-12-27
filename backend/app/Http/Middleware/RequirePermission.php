<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;

class RequirePermission
{
    public function handle(Request $request, Closure $next, string $permission)
    {
        $user = $request->user();
        // "reports.*" is met by any right on that module.
        $allowed = str_ends_with($permission, '.*')
            ? (bool) array_filter($user?->permissions() ?? [], fn (string $p) => str_starts_with($p, substr($permission, 0, -1)))
            : $user?->allows($permission);
        abort_unless($allowed, 403, 'Your role does not allow this.');

        return $next($request);
    }
}
