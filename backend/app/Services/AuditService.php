<?php

namespace App\Services;

use App\Models\ActivityLog;
use Illuminate\Database\Eloquent\Model;

class AuditService
{
    /** Never written to the log, even as a change. */
    private const SECRET = ['password', 'remember_token', 'updated_at', 'created_at'];

    private const WORDS = [
        'gstin' => 'GSTIN', 'pan number' => 'PAN number', 'hsn' => 'HSN', 'ifsc code' => 'IFSC code', 'sku' => 'SKU',
        'pin code' => 'PIN code', 'state code' => 'State', 'tax rate' => 'GST rate', 'tax amount' => 'Tax amount',
    ];

    /** @param list<array{field: string, old: ?string, new: ?string}> $changes */
    public function log(string $action, string $summary, ?string $type = null, ?int $id = null, array $changes = []): void
    {
        ActivityLog::create([
            'user_id' => auth()->id(),
            'action' => $action,
            'summary' => mb_substr($summary, 0, 500),
            'subject_type' => $type,
            'subject_id' => $id,
            'ip' => request()->ip(),
            'field_changes' => $changes ?: null,
        ]);
    }

    /**
     * What a save changed, as field, old value and new value. Take $before = $model->getRawOriginal() ahead of the save.
     *
     * @param  array<string, mixed>  $before
     * @return list<array{field: string, old: ?string, new: ?string}>
     */
    public function diff(Model $model, array $before): array
    {
        $out = [];
        foreach ($model->getChanges() as $key => $new) {
            if (in_array($key, self::SECRET, true)) {
                continue;
            }
            $old = $before[$key] ?? null;
            // A settings blob is compared key by key.
            $oldTree = is_string($old) ? json_decode($old, true) : null;
            $newTree = is_string($new) ? json_decode($new, true) : null;
            if (is_array($oldTree) && is_array($newTree) || is_array($newTree) && $old === null) {
                foreach (array_unique([...array_keys($oldTree ?? []), ...array_keys($newTree)]) as $sub) {
                    $this->push($out, "{$key} {$sub}", $oldTree[$sub] ?? null, $newTree[$sub] ?? null);
                }

                continue;
            }
            $this->push($out, $key, $old, $new);
        }

        return $out;
    }

    /** @param list<array{field: string, old: ?string, new: ?string}> $out */
    private function push(array &$out, string $key, mixed $old, mixed $new): void
    {
        $same = is_numeric($old) && is_numeric($new) ? (float) $old === (float) $new : $this->text($old) === $this->text($new);
        if ($same) {
            return;
        }
        $out[] = ['field' => $this->label($key), 'old' => $this->text($old), 'new' => $this->text($new), 'key' => $key];
    }

    private function text(mixed $v): ?string
    {
        return match (true) {
            $v === null || $v === '' => null,
            is_bool($v) => $v ? 'Yes' : 'No',
            is_array($v) => json_encode($v),
            is_numeric($v) => str_contains((string) $v, '.') ? rtrim(rtrim((string) $v, '0'), '.') : (string) $v,
            default => (string) $v,
        };
    }

    private function label(string $key): string
    {
        $words = strtolower(str_replace('_', ' ', preg_replace('/_id$/', '', $key)));

        return self::WORDS[$words] ?? ucfirst($words);
    }
}
