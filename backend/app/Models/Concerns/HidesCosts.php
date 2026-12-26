<?php

namespace App\Models\Concerns;

/** Drops cost attributes from API output for roles without the costs.view permission. */
trait HidesCosts
{
    public function getHidden()
    {
        $user = auth()->user();
        $hide = $user && ! $user->role->can('costs.view') ? $this->costAttributes() : [];

        return array_merge(parent::getHidden(), $hide);
    }

    /** @return list<string> */
    abstract protected function costAttributes(): array;
}
