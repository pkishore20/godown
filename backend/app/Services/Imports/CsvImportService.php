<?php

namespace App\Services\Imports;

use App\Exceptions\RuleViolationException;
use App\Models\Item;
use App\Models\Party;
use App\Models\Warehouse;
use App\Services\Payments\CollectionService;
use App\Services\PlanLimitService;
use App\Services\Stock\StockOrderService;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;

/** All-or-nothing CSV import with per-row error messages. */
class CsvImportService
{
    private const MAX_ROWS = 5000;

    public const COLUMNS = [
        'items' => ['sku', 'name', 'category', 'unit', 'hsn', 'tax_rate', 'sale_price', 'purchase_price', 'reorder_level', 'barcode'],
        'customers' => ['name', 'phone', 'email', 'gstin', 'address', 'opening_balance'],
        'suppliers' => ['name', 'phone', 'email', 'gstin', 'address', 'opening_balance'],
        'opening_stock' => ['sku', 'warehouse_code', 'qty', 'unit_cost', 'batch_no', 'expiry_date'],
        'bank' => ['date', 'reference', 'amount', 'narration'],
    ];

    private const RULES = [
        'items' => ['sku' => 'required|max:40', 'name' => 'required|max:255', 'category' => 'nullable|max:80', 'unit' => 'nullable|max:15', 'hsn' => 'nullable|max:10', 'tax_rate' => 'nullable|numeric|between:0,50', 'sale_price' => 'nullable|numeric|min:0', 'purchase_price' => 'nullable|numeric|min:0', 'reorder_level' => 'nullable|numeric|min:0', 'barcode' => 'nullable|max:40'],
        'customers' => ['name' => 'required|max:190', 'phone' => 'nullable|max:20', 'email' => 'nullable|email', 'gstin' => 'nullable|size:15', 'address' => 'nullable|max:500', 'opening_balance' => 'nullable|numeric'],
        'opening_stock' => ['sku' => 'required', 'warehouse_code' => 'required', 'qty' => 'required|numeric|gt:0', 'unit_cost' => 'nullable|numeric|min:0', 'batch_no' => 'nullable|max:40', 'expiry_date' => 'nullable|date'],
        'bank' => ['date' => 'required|date', 'reference' => 'required|max:80', 'amount' => 'required|numeric|gt:0', 'narration' => 'nullable|max:255'],
    ];

    public function __construct(private PlanLimitService $limit, private StockOrderService $stock, private CollectionService $collections) {}

    public function import(string $kind, string $path): int
    {
        $rows = $this->read($path, self::COLUMNS[$kind] ?? throw new RuleViolationException('Unknown import type.'));
        $rules = self::RULES[$kind === 'suppliers' ? 'customers' : $kind];
        $errors = [];
        foreach ($rows as $n => $row) {
            $v = Validator::make($row, $rules);
            if ($v->fails()) {
                $errors[] = "Row {$n}: ".$v->errors()->first();
            }
        }
        if ($errors) {
            throw new RuleViolationException(implode(' ', array_slice($errors, 0, 5)));
        }

        return DB::transaction(function () use ($kind, $rows) {
            match ($kind) {
                'items' => $this->items($rows),
                'customers', 'suppliers' => $this->parties($rows, rtrim($kind, 's')),
                'opening_stock' => $this->openingStock($rows),
                'bank' => array_walk($rows, fn ($r) => $this->collections->receive($r['reference'], (float) $r['amount'], date('Y-m-d', strtotime($r['date'])), $r['narration'] ?? null)),
            };

            return count($rows);
        });
    }

    private function read(string $path, array $columns): array
    {
        $handle = fopen($path, 'r');
        $header = array_map(fn ($h) => strtolower(trim((string) $h, " \t\n\r\0\x0B\xEF\xBB\xBF")), fgetcsv($handle, escape: '') ?: []);
        if (! array_intersect($header, $columns)) {
            fclose($handle);
            throw new RuleViolationException('The first row must hold column names: '.implode(', ', $columns));
        }
        $rows = [];
        $n = 1;
        while (($line = fgetcsv($handle, escape: '')) !== false) {
            $n++;
            if ($line === [null]) {
                continue;
            }
            $row = [];
            foreach ($header as $i => $name) {
                if (in_array($name, $columns, true)) {
                    $value = $this->clean($name, (string) ($line[$i] ?? ''));
                    $row[$name] = $value === '' ? null : $value;
                }
            }
            $rows[$n] = $row;
            if (count($rows) > self::MAX_ROWS) {
                throw new RuleViolationException('Split the file: at most '.self::MAX_ROWS.' rows per import.');
            }
        }
        fclose($handle);
        if (! $rows) {
            throw new RuleViolationException('The file has no data rows.');
        }

        return $rows;
    }

    /** Excel on Windows saves Windows-1252 and day-first dates. */
    private function clean(string $column, string $value): string
    {
        if (! mb_check_encoding($value, 'UTF-8')) {
            $value = mb_convert_encoding($value, 'UTF-8', 'Windows-1252');
        }
        $value = trim(str_replace("\0", '', $value));
        if (in_array($column, ['date', 'expiry_date'], true) && preg_match('~^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$~', $value, $m) && checkdate((int) $m[2], (int) $m[1], (int) $m[3])) {
            return sprintf('%04d-%02d-%02d', $m[3], $m[2], $m[1]);
        }

        return $value;
    }

    private function items(array $rows): void
    {
        $new = collect($rows)->pluck('sku')->unique()->diff(Item::pluck('sku'))->count();
        $this->limit->ensureRoom('items', Item::count(), $new);
        foreach ($rows as $row) {
            Item::updateOrCreate(['sku' => $row['sku']], array_filter($row, fn ($v) => $v !== null));
        }
    }

    private function parties(array $rows, string $type): void
    {
        foreach ($rows as $row) {
            $row = array_filter($row, fn ($v) => $v !== null);
            if (isset($row['gstin'])) {
                $row['state_code'] = substr($row['gstin'], 0, 2);
            }
            Party::updateOrCreate(['type' => $type, 'name' => $row['name']], $row);
        }
    }

    private function openingStock(array $rows): void
    {
        $items = Item::pluck('id', 'sku');
        $warehouses = Warehouse::pluck('id', 'code');
        $grouped = [];
        foreach ($rows as $n => $row) {
            $item = $items[$row['sku']] ?? throw new RuleViolationException("Row {$n}: unknown SKU {$row['sku']}.");
            $warehouse = $warehouses[$row['warehouse_code']] ?? throw new RuleViolationException("Row {$n}: unknown warehouse {$row['warehouse_code']}.");
            $grouped[$warehouse][] = ['item_id' => $item] + array_filter($row, fn ($v) => $v !== null);
        }
        foreach ($grouped as $warehouse => $lines) {
            $this->stock->create('opening', ['warehouse_id' => $warehouse, 'lines' => $lines, 'reason' => 'CSV import']);
        }
    }
}
