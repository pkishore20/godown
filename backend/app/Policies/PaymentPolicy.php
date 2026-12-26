<?php

namespace App\Policies;

use App\Models\Payment;
use App\Models\User;
use Illuminate\Auth\Access\Response;

/** Money in belongs to sales, money out to purchases; accounts may handle both. */
class PaymentPolicy
{
    public function viewAny(User $user, string $direction): Response
    {
        return $this->can($user, $direction, 'view');
    }

    public function view(User $user, Payment $payment): Response
    {
        return $this->can($user, $payment->direction, 'view');
    }

    public function create(User $user, string $direction): Response
    {
        return $this->can($user, $direction, 'edit');
    }

    public function cancel(User $user, Payment $payment): Response
    {
        return $this->can($user, $payment->direction, 'edit');
    }

    private function can(User $user, string $direction, string $ability): Response
    {
        $module = $direction === 'in' ? 'sales' : 'purchases';
        $role = $user->role;
        // Money paid to suppliers gives purchase prices away.
        $allowed = ($direction === 'in' || $role->can('costs.view')) && ($role->can("$module.$ability") || $role->can("accounts.$ability"));

        return $allowed ? Response::allow() : Response::deny('Your role does not allow this.');
    }
}
