<?php

namespace App\Enums;

use App\Support\Access;

enum Role: string
{
    case Owner = 'owner';
    case Manager = 'manager';
    case Sales = 'sales';
    case Purchase = 'purchase';
    case Warehouse = 'warehouse';
    case Accountant = 'accountant';
    /** Permissions come from the user's custom role; on its own this grants nothing. */
    case Custom = 'custom';

    /** @return list<string> */
    public function permissions(): array
    {
        // Listed broadly here; Access spells out what each covers.
        return $this === self::Custom ? [] : Access::expand(match ($this) {
            self::Owner => ['notifications.view', 'items.view', 'costs.view', 'items.edit', 'stock.view', 'stock.edit', 'sales.view', 'sales.edit', 'purchases.view', 'purchases.edit', 'accounts.view', 'accounts.edit', 'reports.view', 'approve', 'settings.manage', 'users.manage'],
            self::Manager => ['notifications.view', 'items.view', 'costs.view', 'items.edit', 'stock.view', 'stock.edit', 'sales.view', 'sales.edit', 'purchases.view', 'purchases.edit', 'accounts.view', 'accounts.edit', 'reports.view', 'approve'],
            self::Sales => ['notifications.view', 'items.view', 'stock.view', 'sales.view', 'sales.edit'],
            self::Purchase => ['notifications.view', 'items.view', 'costs.view', 'stock.view', 'purchases.view', 'purchases.edit'],
            self::Warehouse => ['notifications.view', 'items.view', 'stock.view', 'stock.edit', 'sales.view', 'purchases.view'],
            self::Accountant => ['notifications.view', 'items.view', 'costs.view', 'stock.view', 'sales.view', 'purchases.view', 'accounts.view', 'accounts.edit', 'reports.view'],
        });
    }

    public function can(string $permission): bool
    {
        return in_array($permission, $this->permissions(), true);
    }
}
