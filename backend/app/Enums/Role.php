<?php

namespace App\Enums;

enum Role: string
{
    case Owner = 'owner';
    case Manager = 'manager';
    case Sales = 'sales';
    case Purchase = 'purchase';
    case Warehouse = 'warehouse';
    case Accountant = 'accountant';

    /** @return list<string> */
    public function permissions(): array
    {
        return match ($this) {
            self::Owner => ['items.view', 'costs.view', 'items.edit', 'stock.view', 'stock.edit', 'sales.view', 'sales.edit', 'purchases.view', 'purchases.edit', 'accounts.view', 'accounts.edit', 'reports.view', 'approve', 'settings.manage', 'users.manage'],
            self::Manager => ['items.view', 'costs.view', 'items.edit', 'stock.view', 'stock.edit', 'sales.view', 'sales.edit', 'purchases.view', 'purchases.edit', 'accounts.view', 'accounts.edit', 'reports.view', 'approve'],
            self::Sales => ['items.view', 'stock.view', 'sales.view', 'sales.edit'],
            self::Purchase => ['items.view', 'costs.view', 'stock.view', 'purchases.view', 'purchases.edit'],
            self::Warehouse => ['items.view', 'stock.view', 'stock.edit', 'sales.view', 'purchases.view'],
            self::Accountant => ['items.view', 'costs.view', 'stock.view', 'sales.view', 'purchases.view', 'accounts.view', 'accounts.edit', 'reports.view'],
        };
    }

    public function can(string $permission): bool
    {
        return in_array($permission, $this->permissions(), true);
    }
}
