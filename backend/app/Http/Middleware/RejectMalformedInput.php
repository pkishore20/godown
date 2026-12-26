<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;

/** Input no screen ever sends, which would otherwise reach PHP or PostgreSQL and fail as a 500. */
class RejectMalformedInput
{
    public function handle(Request $request, Closure $next)
    {
        foreach ($request->query() as $value) {
            abort_if(is_array($value), 400, 'Invalid request.');
        }
        $all = [$request->query(), $request->post(), $request->json()->all()];
        array_walk_recursive($all, fn ($v) => abort_if(is_string($v) && str_contains($v, "\0"), 400, 'Invalid request.'));
        foreach ($request->route()?->parameters() ?? [] as $value) {
            abort_if(is_string($value) && ctype_digit($value) && strlen($value) > 18, 404);
        }

        return $next($request);
    }
}
