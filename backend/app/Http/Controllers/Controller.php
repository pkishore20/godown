<?php

namespace App\Http\Controllers;

use App\Services\Insights\ReportFile;
use App\Support\Tenant;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\StreamedResponse;

abstract class Controller
{
    protected function companyId(): int
    {
        return app(Tenant::class)->id();
    }

    protected function perPage(Request $request): int
    {
        return min(max((int) $request->query('per_page', 50), 1), 500);
    }

    /** Case-insensitive "contains" with wildcards escaped. */
    protected function like(string $term): string
    {
        return '%'.addcslashes($term, '%_\\').'%';
    }

    /**
     * Limit a query to the ?from= and ?to= dates, either of which may be left out.
     *
     * @template T of \Illuminate\Database\Eloquent\Model
     *
     * @param  Builder<T>  $query
     * @return Builder<T>
     */
    protected function period(Builder $query, Request $request): Builder
    {
        $request->validate(['from' => 'nullable|date_format:Y-m-d', 'to' => 'nullable|date_format:Y-m-d']);

        return $query->when($request->query('from'), fn ($q, $d) => $q->where('date', '>=', $d))
            ->when($request->query('to'), fn ($q, $d) => $q->where('date', '<=', $d));
    }

    /** The list was asked for as a file: ?format=csv, xlsx or pdf. */
    protected function wantsFile(Request $request, ?string $module = null): bool
    {
        $asked = isset(ReportFile::FORMATS[(string) $request->query('format')]);
        if ($asked && $module) {
            $this->need($request, "{$module}.export");
        }

        return $asked;
    }

    protected function need(Request $request, string $permission): void
    {
        abort_unless($request->user()->allows($permission), 403, 'Your role does not allow this.');
    }

    /**
     * The rows as a download, in the format asked for.
     *
     * @param  iterable<array<string, mixed>|object>  $rows
     */
    protected function file(string $name, iterable $rows, ?string $format = null): StreamedResponse
    {
        $format ??= (string) request()->query('format');
        $format = isset(ReportFile::FORMATS[$format]) ? $format : 'csv';
        $content = app(ReportFile::class)->render($this->csvText($rows), $format, ucfirst(str_replace(['_', '-'], ' ', $name)));

        return response()->streamDownload(fn () => print ($content), "{$name}.{$format}", ['Content-Type' => ReportFile::FORMATS[$format]]);
    }

    /**
     * Order a list by the column header the user clicked (?sort=&dir=), or newest first for ?sort=new.
     * Without either, the query keeps its own order.
     *
     * @template T of \Illuminate\Database\Eloquent\Model
     *
     * @param  Builder<T>  $query
     * @param  array<string, mixed>  $columns  sort key => column, expression or subquery; anything else is ignored
     * @return Builder<T>
     */
    protected function sorted(Builder $query, Request $request, array $columns): Builder
    {
        $sort = (string) $request->query('sort');
        if ($sort !== 'new' && ! isset($columns[$sort])) {
            return $query;
        }
        $query->reorder();
        if (isset($columns[$sort])) {
            $query->orderBy($columns[$sort], $request->query('dir') === 'desc' ? 'desc' : 'asc');
        }

        return $query->orderByDesc($query->getModel()->qualifyColumn('id'));
    }

    /** @param  iterable<array<string, mixed>|object>  $rows */
    protected function csvText(iterable $rows): string
    {
        ob_start();
        $this->writeCsv('php://output', $rows);

        return (string) ob_get_clean();
    }

    /** @param  iterable<array<string, mixed>|object>  $rows */
    private function writeCsv(string $target, iterable $rows): void
    {
        $out = fopen($target, 'w');
        $first = true;
        foreach ($rows as $row) {
            $row = (array) $row;
            if ($first) {
                fputcsv($out, array_keys($row), escape: '');
                $first = false;
            }
            // Neutralise spreadsheet formula injection from free-text fields.
            fputcsv($out, array_map(fn ($v) => is_string($v) && ! is_numeric($v) && preg_match('/^[=+\-@\t\r]/', $v) ? "'".$v : $v, $row), escape: '');
        }
        fclose($out);
    }
}
