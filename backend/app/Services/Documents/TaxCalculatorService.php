<?php

namespace App\Services\Documents;

/** Server-side GST math. Prices are tax-exclusive. */
class TaxCalculatorService
{
    /** @return array{gross: float, discount: float, taxable: float, tax_amount: float, total: float} */
    public function line(float $qty, float $price, float $discountPct, float $taxRate): array
    {
        $gross = round($qty * $price, 2);
        $discount = round($gross * $discountPct / 100, 2);
        $taxable = round($gross - $discount, 2);
        $tax = round($taxable * $taxRate / 100, 2);

        return ['gross' => $gross, 'discount' => $discount, 'taxable' => $taxable, 'tax_amount' => $tax, 'total' => round($taxable + $tax, 2)];
    }

    /** @param list<array> $lines */
    public function totals(array $lines, bool $interState, bool $roundTotals): array
    {
        $sum = fn (string $k) => round(array_sum(array_column($lines, $k)), 2);
        $tax = $sum('tax_amount');
        $gross = $sum('total');
        $total = $roundTotals ? round($gross) : $gross;
        $cgst = $interState ? 0 : round($tax / 2, 2);

        return [
            'subtotal' => $sum('gross'), 'discount' => $sum('discount'), 'taxable' => $sum('taxable'),
            'cgst' => $cgst, 'sgst' => $interState ? 0 : round($tax - $cgst, 2), 'igst' => $interState ? $tax : 0,
            'round_off' => round($total - $gross, 2), 'total' => $total,
        ];
    }
}
