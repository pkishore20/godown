<?php

namespace App\Enums;

/** All behaviour that differs between sales and purchase papers lives here. */
enum DocType: string
{
    case Quotation = 'quotation';
    case SalesOrder = 'sales_order';
    case Challan = 'delivery_challan';
    case Invoice = 'invoice';
    case CreditNote = 'credit_note';
    case PurchaseOrder = 'purchase_order';
    case GoodsReceipt = 'goods_receipt';
    case Bill = 'bill';
    case DebitNote = 'debit_note';

    public function isSale(): bool
    {
        return in_array($this, [self::Quotation, self::SalesOrder, self::Challan, self::Invoice, self::CreditNote], true);
    }

    public function module(): string
    {
        return $this->isSale() ? 'sales' : 'purchases';
    }

    public function partyType(): string
    {
        return $this->isSale() ? 'customer' : 'supplier';
    }

    public function prefix(): string
    {
        return match ($this) {
            self::Quotation => 'QT', self::SalesOrder => 'SO', self::Challan => 'DC', self::Invoice => 'INV',
            self::CreditNote => 'CN', self::PurchaseOrder => 'PO', self::GoodsReceipt => 'GRN',
            self::Bill => 'BILL', self::DebitNote => 'DN',
        };
    }

    /** @return list<self> types this one may be raised from */
    public function sources(): array
    {
        return match ($this) {
            self::Quotation, self::PurchaseOrder => [],
            self::SalesOrder => [self::Quotation],
            self::Challan => [self::SalesOrder],
            self::Invoice => [self::Quotation, self::SalesOrder, self::Challan],
            self::CreditNote => [self::Invoice],
            self::GoodsReceipt => [self::PurchaseOrder],
            self::Bill => [self::PurchaseOrder, self::GoodsReceipt],
            self::DebitNote => [self::Bill],
        };
    }

    /** +1 adds stock, -1 removes, 0 none. A paper raised from a challan/GRN does not move stock again. */
    public function stockDirection(?self $source): int
    {
        return match ($this) {
            self::Challan => -1,
            self::Invoice => $source === self::Challan ? 0 : -1,
            self::CreditNote => 1,
            self::GoodsReceipt => 1,
            self::Bill => $source === self::GoodsReceipt ? 0 : 1,
            self::DebitNote => -1,
            default => 0,
        };
    }

    /** Creates money owed (invoice, bill). */
    public function isPayable(): bool
    {
        return $this === self::Invoice || $this === self::Bill;
    }

    public function initialStatus(): string
    {
        return match ($this) {
            self::Quotation => 'sent',
            self::SalesOrder, self::PurchaseOrder => 'confirmed',
            self::Invoice, self::Bill => 'unpaid',
            default => 'posted',
        };
    }
}
