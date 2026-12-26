<?php

namespace App\Policies;

use App\Models\Party;
use App\Models\User;
use Illuminate\Auth\Access\Response;

/** Customers follow the sales permissions, suppliers the purchases ones. */
class PartyPolicy
{
    public function viewAny(User $user, string $type): Response
    {
        return $this->can($user, $type, 'view');
    }

    public function view(User $user, Party $party): Response
    {
        return $this->can($user, $party->type, 'view');
    }

    public function create(User $user, string $type): Response
    {
        return $this->can($user, $type, 'edit');
    }

    public function update(User $user, Party $party): Response
    {
        return $this->can($user, $party->type, 'edit');
    }

    private function can(User $user, string $type, string $ability): Response
    {
        $module = $type === 'customer' ? 'sales' : 'purchases';

        return $user->role->can("$module.$ability") ? Response::allow() : Response::deny('Your role does not allow this.');
    }
}
