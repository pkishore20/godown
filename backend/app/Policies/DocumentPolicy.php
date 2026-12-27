<?php

namespace App\Policies;

use App\Enums\DocType;
use App\Models\Document;
use App\Models\User;
use Illuminate\Auth\Access\Response;

/** Sales papers follow the sales permissions, purchase papers the purchases ones. */
class DocumentPolicy
{
    public function viewAny(User $user, DocType $type): Response
    {
        return $this->can($user, $type->module().'.view');
    }

    public function view(User $user, Document $document): Response
    {
        return $this->can($user, $document->type->module().'.view');
    }

    public function create(User $user, DocType $type): Response
    {
        return $this->can($user, $type->module().'.create');
    }

    public function update(User $user, Document $document): Response
    {
        return $this->can($user, $document->type->module().'.edit');
    }

    /** Posted papers are never edited; cancelling is how one is removed. */
    public function delete(User $user, Document $document): Response
    {
        return $this->can($user, $document->type->module().'.delete');
    }

    /** Warehouse staff pick and pack sales orders they may only view. */
    public function progress(User $user, Document $document): Response
    {
        return $user->allows('stock.edit') ? $this->view($user, $document) : $this->update($user, $document);
    }

    /** Matching a bill compares purchase prices. */
    public function match(User $user, Document $document): Response
    {
        return $user->allows('costs.view') ? $this->view($user, $document) : $this->can($user, 'costs.view');
    }

    private function can(User $user, string $permission): Response
    {
        return $user->allows($permission) ? Response::allow() : Response::deny('Your role does not allow this.');
    }
}
