<?php

namespace App\Services\Insights;

use App\Enums\DocType;
use App\Models\Item;
use App\Models\Party;
use App\Models\User;
use App\Models\Warehouse;

/**
 * What can be chosen for each report: its columns, the money column an amount range applies to,
 * whether dates change it, and its filter. Filtering works on the finished rows.
 */
class ReportLayout
{
    /** report => [columns, amount column, uses the dates, filter] */
    private const LAYOUTS = [
        'sales-by-item' => [['sku', 'name', 'category', 'hsn', 'unit', 'invoices', 'qty', 'avg_price', 'taxable', 'tax', 'total'], 'total', true, 'category'],
        'sales-by-customer' => [['party', 'gstin', 'phone', 'documents', 'last_date', 'taxable', 'cgst', 'sgst', 'igst', 'total', 'paid', 'balance'], 'total', true, 'customer'],
        'purchases-by-supplier' => [['party', 'gstin', 'phone', 'documents', 'last_date', 'taxable', 'cgst', 'sgst', 'igst', 'total', 'paid', 'balance'], 'total', true, 'supplier'],
        'day-book' => [['date', 'type', 'number', 'party', 'reference', 'status', 'method', 'tax', 'amount'], 'amount', true, 'type'],
        'stock-summary' => [['sku', 'name', 'category', 'warehouse', 'qty', 'unit', 'reorder_level', 'sale_price', 'value'], 'value', false, 'warehouse'],
        'stock-movement' => [['sku', 'name', 'category', 'unit', 'movements', 'qty_in', 'qty_out', 'net_qty'], null, true, 'category'],
        'low-stock' => [['sku', 'name', 'category', 'unit', 'on_hand', 'reorder_level', 'reorder_qty', 'shortfall_qty', 'sale_price'], null, false, 'category'],
        'receivables-ageing' => [['party', 'phone', 'gstin', 'documents', 'since', 'not_due', 'days_1_30', 'days_31_60', 'over_60', 'total'], 'total', false, 'customer'],
        'payables-ageing' => [['party', 'phone', 'gstin', 'documents', 'since', 'not_due', 'days_1_30', 'days_31_60', 'over_60', 'total'], 'total', false, 'supplier'],
    ];

    /** @return array{columns: list<string>, amount: ?string, dated: bool, filter: array{key: string, text: string, options: list<string>}} */
    public function for(string $report, User $user): array
    {
        [$columns, $amount, $dated, $filter] = self::LAYOUTS[$report];
        // The stock value is cost: without it there is neither the column nor an amount to range over.
        if ($report === 'stock-summary' && ! $user->allows('costs.view')) {
            $columns = array_values(array_diff($columns, ['value']));
            $amount = null;
        }

        [$key, $text, $options] = match ($filter) {
            'type' => ['type', 'Transaction type', [...array_map(fn (DocType $t) => $t->value, DocType::cases()), 'payment_in', 'payment_out', 'expense']],
            'warehouse' => ['warehouse', 'Warehouse', Warehouse::orderBy('name')->pluck('name')->all()],
            'category' => ['category', 'Category', Item::whereNotNull('category')->distinct()->orderBy('category')->pluck('category')->all()],
            default => ['party', ucfirst($filter), Party::where('type', $filter)->orderBy('name')->pluck('name')->all()],
        };

        return ['columns' => $columns, 'amount' => $amount, 'dated' => $dated, 'filter' => ['key' => $key, 'text' => $text, 'options' => array_values($options)]];
    }

    /**
     * Keep the rows that pass the filter and amount range, then only the chosen columns.
     *
     * @param  list<object>  $rows
     * @param  list<string>  $columns
     * @param  list<string>  $only  values of the report's filter; empty keeps all
     * @return list<array<string, mixed>>
     */
    public function apply(array $rows, array $columns, ?string $amount, string $filterKey, array $only, ?float $min, ?float $max): array
    {
        // Item reports carry no category, so it is looked up by item code.
        $categories = $filterKey === 'category' && $only ? Item::pluck('category', 'sku') : null;
        $kept = [];
        foreach ($rows as $row) {
            $row = (array) $row;
            $value = $categories ? $categories->get($row['sku']) : ($row[$filterKey] ?? null);
            if ($only && ! in_array($value, $only, true)) {
                continue;
            }
            if ($amount !== null && (($min !== null && (float) $row[$amount] < $min) || ($max !== null && (float) $row[$amount] > $max))) {
                continue;
            }
            $kept[] = array_merge(array_fill_keys($columns, null), array_intersect_key($row, array_flip($columns)));
        }

        return $kept;
    }
}
