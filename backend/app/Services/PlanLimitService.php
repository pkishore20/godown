<?php

namespace App\Services;

use App\Exceptions\RuleViolationException;
use App\Models\Company;
use App\Support\Tenant;

class PlanLimitService
{
    public function __construct(private Tenant $tenant) {}

    public function ensureRoom(string $resource, int $current, int $adding = 1): void
    {
        $plan = Company::findOrFail($this->tenant->id())->plan ?? 'starter';
        $limit = config("plans.$plan.$resource");
        if ($limit !== null && $current + $adding > $limit) {
            throw new RuleViolationException("Your plan allows {$limit} {$resource}. Upgrade to add more.");
        }
    }
}
