<?php

namespace App\Support;

/** The company the current request or job acts for. Bound as a scoped singleton. */
class Tenant
{
    public ?int $companyId = null;

    public function id(): int
    {
        return $this->companyId ?? throw new \LogicException('No tenant set.');
    }

    public function run(int $companyId, callable $callback): mixed
    {
        $previous = $this->companyId;
        $this->companyId = $companyId;
        try {
            return $callback();
        } finally {
            $this->companyId = $previous;
        }
    }
}
