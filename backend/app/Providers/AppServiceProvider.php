<?php

namespace App\Providers;

use App\Support\Tenant;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        $this->app->scoped(Tenant::class);
    }

    public function boot(): void
    {
        // The frontend reads objects as they are, without a "data" wrapper.
        JsonResource::withoutWrapping();
        Model::preventSilentlyDiscardingAttributes(! $this->app->isProduction());

        RateLimiter::for('api', fn (Request $r) => Limit::perMinute((int) config('app.api_rate_limit'))->by($r->user()?->id ?: $r->ip()));
        RateLimiter::for('login', fn (Request $r) => [
            Limit::perMinute(5)->by($email = strtolower(is_string($r->input('email')) ? $r->input('email') : '').'|'.$r->ip()),
            // By account alone too, so changing the apparent address does not allow endless guessing.
            Limit::perMinute(15)->by(strtok($email, '|') ?: $r->ip()),
            Limit::perMinute(30)->by($r->ip()),
        ]);
        RateLimiter::for('public', fn (Request $r) => Limit::perMinute(60)->by($r->ip()));
    }
}
