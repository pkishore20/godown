<?php

namespace App\Support;

/** Every right a role can hold, written "module.action". */
class Access
{
    /**
     * module => [name, the actions it has]. "view" is shown as "Show" on screen.
     * An action is left out where the app has nothing for it to allow.
     */
    public const MODULES = [
        'items' => ['Items', ['view', 'create', 'edit', 'export', 'analytics']],
        'stock' => ['Stock', ['view', 'create', 'edit', 'export', 'analytics']],
        'sales' => ['Sales & customers', ['view', 'create', 'edit', 'delete', 'export', 'analytics', 'activity']],
        'purchases' => ['Purchases & vendors', ['view', 'create', 'edit', 'delete', 'export', 'analytics', 'activity']],
        'accounts' => ['Accounts', ['view', 'create', 'edit', 'delete', 'export', 'analytics']],
        'reports' => ['Reports', ['view', 'create', 'delete', 'export']],
    ];

    /** Rights that belong to no single action. */
    public const EXTRAS = ['costs.view' => 'See purchase costs & profit', 'approve' => 'Approve documents', 'settings.manage' => 'Company settings', 'notifications.view' => 'Notifications'];

    /** @return list<string> everything a custom role may hold; managing users and roles stays with the owner */
    public static function grantable(): array
    {
        $all = [];
        foreach (self::MODULES as $module => [, $actions]) {
            foreach ($actions as $action) {
                $all[] = "{$module}.{$action}";
            }
        }

        return [...$all, ...array_keys(self::EXTRAS)];
    }

    /**
     * Spell out what "view" and "edit" used to cover: seeing included exporting, figures and history,
     * changing included adding and cancelling, and anyone could keep reports.
     *
     * @param  list<string>  $broad
     * @return list<string>
     */
    public static function expand(array $broad): array
    {
        $all = [...$broad, 'reports.create', 'reports.delete', 'reports.export'];
        foreach ($broad as $permission) {
            [$module, $action] = array_pad(explode('.', $permission), 2, '');
            $more = match ($action) {
                'view' => ['export', 'analytics', 'activity'],
                'edit' => ['create', 'delete'],
                default => [],
            };
            foreach ($more as $extra) {
                $all[] = "{$module}.{$extra}";
            }
        }

        return array_values(array_intersect([...self::grantable(), 'users.manage'], $all));
    }

    /**
     * Doing anything with a module means being able to see it. Reports are the exception:
     * "reports.view" is the advisor and branch overview, not needed to keep a report.
     *
     * @param  list<string>  $ticked
     * @return list<string>
     */
    public static function complete(array $ticked): array
    {
        foreach ($ticked as $permission) {
            [$module] = explode('.', $permission);
            if (isset(self::MODULES[$module]) && $module !== 'reports') {
                $ticked[] = "{$module}.view";
            }
        }

        return array_values(array_intersect(self::grantable(), $ticked));
    }
}
