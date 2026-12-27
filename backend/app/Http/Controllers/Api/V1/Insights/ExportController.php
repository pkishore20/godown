<?php

namespace App\Http\Controllers\Api\V1\Insights;

use App\Http\Controllers\Controller;
use App\Services\Insights\ReportFile;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/** Writes a table the browser is already showing into a file. It reads nothing from the database. */
class ExportController extends Controller
{
    public function __invoke(Request $request)
    {
        $data = $request->validate([
            'name' => 'required|string|max:80',
            'format' => ['required', Rule::in(array_keys(ReportFile::FORMATS))],
            'rows' => 'required|array|min:1|max:5001',
            'rows.*' => 'required|array|max:30',
            'rows.*.*' => 'nullable|string|max:1000',
        ]);
        $header = array_map(fn ($h) => (string) $h, array_shift($data['rows']));
        $rows = array_map(fn ($row) => array_combine($header, array_pad(array_slice(array_values($row), 0, count($header)), count($header), '')), $data['rows']);

        return $this->file($data['name'], $rows ?: [array_fill_keys($header, '')], $data['format']);
    }
}
