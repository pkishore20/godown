<?php

namespace App\Services;

use App\Exceptions\RuleViolation;
use App\Models\Company;
use App\Support\Tenant;

class PlanLimit
{
    public function __construct(private Tenant $tenant) {}

    public function ensureRoom(string $resource, int $current, int $adding = 1): void
    {
        $plan = Company::findOrFail($this->tenant->id())->plan ?? 'starter';
        $limit = config("plans.$plan.$resource");
        if ($limit !== null && $current + $adding > $limit) {
            throw new RuleViolation("Your plan allows {$limit} {$resource}. Upgrade to add more.");
        }
    }
}
