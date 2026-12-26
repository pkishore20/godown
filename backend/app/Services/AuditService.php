<?php

namespace App\Services;

use App\Models\ActivityLog;

class AuditService
{
    public function log(string $action, string $summary, ?string $type = null, ?int $id = null): void
    {
        ActivityLog::create([
            'user_id' => auth()->id(),
            'action' => $action,
            'summary' => mb_substr($summary, 0, 500),
            'subject_type' => $type,
            'subject_id' => $id,
            'ip' => request()->ip(),
        ]);
    }
}
