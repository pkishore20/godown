<?php

namespace App\Console\Commands;

use App\Models\Company;
use Illuminate\Console\Command;

/** Plans are set by the reseller, never by the tenant. */
class SetCompanyPlanCommand extends Command
{
    protected $signature = 'company:plan {company} {plan}';

    protected $description = 'Set a tenant subscription plan';

    public function handle(): int
    {
        $plan = $this->argument('plan');
        if (! config("plans.$plan")) {
            $this->error('Plans: '.implode(', ', array_keys(config('plans'))));

            return self::FAILURE;
        }
        $company = (int) $this->argument('company');
        Company::findOrFail($company)->forceFill(['plan' => $plan])->save();
        $this->info("Company {$company} is now on {$plan}.");

        return self::SUCCESS;
    }
}
