<?php

namespace App\Console\Commands;

use App\Models\User;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rules\Password;

/** Recovery for a locked-out owner; staff passwords are reset inside the app. */
class ResetUserPasswordCommand extends Command
{
    protected $signature = 'user:password {email}';

    protected $description = 'Reset a user password';

    public function handle(): int
    {
        $user = User::where('email', strtolower($this->argument('email')))->first();
        if (! $user) {
            $this->error('No user with that email.');

            return self::FAILURE;
        }
        $password = $this->secret('New password (8+ characters, letters and numbers)');
        $check = Validator::make(['password' => $password], ['password' => ['required', Password::min(8)->letters()->numbers()]]);
        if ($check->fails()) {
            $this->error($check->errors()->first());

            return self::FAILURE;
        }
        $user->update(['password' => $password]);
        DB::table('sessions')->where('user_id', $user->id)->delete();
        $this->info('Password changed and existing sessions signed out.');

        return self::SUCCESS;
    }
}
