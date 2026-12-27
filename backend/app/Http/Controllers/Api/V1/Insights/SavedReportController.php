<?php

namespace App\Http\Controllers\Api\V1\Insights;

use App\Exceptions\RuleViolationException;
use App\Http\Controllers\Controller;
use App\Http\Requests\Accounts\PeriodRequest;
use App\Models\SavedReport;
use App\Services\AuditService;
use App\Services\Insights\ReportFile;
use App\Services\Insights\ReportLayout;
use App\Services\Insights\ReportService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Mail\Message;
use Illuminate\Support\Facades\Mail;
use Illuminate\Validation\Rule;

/** Reports kept as generated, to download or email later. */
class SavedReportController extends Controller
{
    public function index(Request $request)
    {
        $query = $this->visible($request)->with('user:id,name')
            ->when($request->query('report'), fn ($q, $r) => $q->where('report', $r))
            ->when($request->query('q'), fn ($q, $t) => $q->whereLike('name', $this->like($t)))
            ->orderByDesc('id');
        $this->sorted($query, $request, ['report' => 'report', 'name' => 'name', 'format' => 'format', 'size' => 'size', 'date' => 'created_at']);
        if ($this->wantsFile($request, 'reports')) {
            return $this->file('saved-reports', $query->lazy()->map(fn (SavedReport $r) => [
                'report' => $r->report, 'name' => $r->name, 'format' => $r->format, 'size_bytes' => $r->size, 'generated' => (string) $r->created_at, 'by' => $r->user?->name,
            ]));
        }

        return $query->paginate($this->perPage($request), ['id', 'company_id', 'user_id', 'report', 'format', 'name', 'from', 'to', 'has_costs', 'size', 'created_at']);
    }

    /** What the "Generate report" page offers for one report type. */
    public function options(Request $request, ReportLayout $layout)
    {
        $key = (string) $request->query('report');
        ReportController::authorizeReport($request->user(), $key);

        return $layout->for($key, $request->user());
    }

    public function store(PeriodRequest $request, ReportService $reports, ReportLayout $layout, ReportFile $files, AuditService $audit)
    {
        $key = (string) $request->validate(['report' => 'required|string'])['report'];
        ReportController::authorizeReport($request->user(), $key);
        $options = $layout->for($key, $request->user());
        // An amount range on a report without an amount would silently do nothing.
        $amount = $options['amount'] === null ? 'prohibited' : 'nullable|numeric|min:0';
        $data = $request->validate([
            'name' => 'nullable|string|max:120',
            'format' => ['nullable', Rule::in(array_keys(ReportFile::FORMATS))],
            'columns' => 'nullable|array|min:1',
            'columns.*' => ['string', 'distinct', Rule::in($options['columns'])],
            'only' => 'nullable|array|max:500',
            'only.*' => ['string', Rule::in($options['filter']['options'])],
            'min_amount' => $amount,
            'max_amount' => $amount.($request->filled('min_amount') ? '|gte:min_amount' : ''),
        ]);

        [$from, $to] = $request->period();
        // Keep the report's own column order, whatever order they were ticked in.
        $columns = array_values(array_intersect($options['columns'], $data['columns'] ?? $options['columns']));
        $rows = $layout->apply(
            ReportController::rows($request->user(), $reports, $key, $from, $to),
            $columns,
            $options['amount'],
            $options['filter']['key'],
            $data['only'] ?? [],
            isset($data['min_amount']) ? (float) $data['min_amount'] : null,
            isset($data['max_amount']) ? (float) $data['max_amount'] : null,
        );
        // With no rows the file still says which columns were asked for.
        $content = $rows ? $this->csvText($rows) : implode(',', $columns)."\n";

        $format = $data['format'] ?? 'csv';
        $name = $data['name'] ?? ReportController::REPORTS[$key][0]." {$from} to {$to}";

        $saved = SavedReport::create([
            'user_id' => $request->user()->id,
            'report' => $key,
            'format' => $format,
            'name' => $name,
            'from' => $from,
            'to' => $to,
            'has_costs' => $request->user()->allows('costs.view'),
            'size' => strlen($files->render($content, $format, $name)),
            'content' => $content,
        ]);
        $audit->log('created', "Report {$saved->name}", 'report', $saved->id);

        return response()->json($saved, 201);
    }

    public function download(Request $request, int $id, ReportFile $files)
    {
        $report = $this->visible($request)->findOrFail($id);

        $file = trim((string) preg_replace('/[^A-Za-z0-9._-]+/', '_', $report->name), '_.') ?: "report-{$report->id}";

        $content = $files->render($report->content, $report->format, $report->name);

        return response()->streamDownload(fn () => print ($content), "{$file}.{$report->format}", ['Content-Type' => ReportFile::FORMATS[$report->format]]);
    }

    public function share(Request $request, int $id, ReportFile $files, AuditService $audit)
    {
        $data = $request->validate(['email' => 'required|email|max:190']);
        $report = $this->visible($request)->findOrFail($id);
        if (config('mail.default') === 'log') {
            throw new RuleViolationException('Email is not set up on this server, so nothing was sent. Download the report instead.');
        }
        $content = $files->render($report->content, $report->format, $report->name);
        Mail::raw("{$request->user()->name} shared the report \"{$report->name}\" with you.", fn (Message $m) => $m->to($data['email'])
            ->subject("Report: {$report->name}")
            ->attachData($content, "{$report->report}-{$report->id}.{$report->format}", ['mime' => ReportFile::FORMATS[$report->format]]));
        $audit->log('shared', "Report {$report->name} sent to {$data['email']}", 'report', $report->id);

        return response()->noContent();
    }

    public function destroy(Request $request, int $id, AuditService $audit)
    {
        $report = $this->visible($request)->findOrFail($id);
        abort_unless($report->user_id === $request->user()->id || $request->user()->allows('users.manage'), 403, 'Only the person who made this report, or the owner, can delete it.');
        $report->delete();
        $audit->log('deleted', "Report {$report->name}", 'report', $id);

        return response()->noContent();
    }

    /** @return Builder<SavedReport> Only reports this user could generate today. */
    private function visible(Request $request): Builder
    {
        $user = $request->user();

        return SavedReport::whereIn('report', ReportController::allowed($user))
            ->when(! $user->allows('costs.view'), fn ($q) => $q->where('has_costs', false));
    }
}
