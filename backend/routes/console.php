<?php

use App\Models\Company;
use App\Models\User;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rules\Password;

// Plans are set by the reseller, never by the tenant.
Artisan::command('company:plan {company} {plan}', function (int $company, string $plan) {
    if (! config("plans.$plan")) {
        $this->error('Plans: '.implode(', ', array_keys(config('plans'))));

        return 1;
    }
    Company::findOrFail($company)->forceFill(['plan' => $plan])->save();
    $this->info("Company {$company} is now on {$plan}.");
})->purpose('Set a tenant subscription plan');

// Recovery for a locked-out owner; staff passwords are reset inside the app.
Artisan::command('user:password {email}', function (string $email) {
    $user = User::where('email', strtolower($email))->first();
    if (! $user) {
        $this->error('No user with that email.');

        return 1;
    }
    $password = $this->secret('New password (8+ characters, letters and numbers)');
    $check = Validator::make(['password' => $password], ['password' => ['required', Password::min(8)->letters()->numbers()]]);
    if ($check->fails()) {
        $this->error($check->errors()->first());

        return 1;
    }
    $user->update(['password' => $password]);
    DB::table('sessions')->where('user_id', $user->id)->delete();
    $this->info('Password changed and existing sessions signed out.');
})->purpose('Reset a user password');
