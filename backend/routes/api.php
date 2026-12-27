<?php

use App\Http\Controllers\Api\V1\Accounts\AccountsController;
use App\Http\Controllers\Api\V1\Auth\AuthController;
use App\Http\Controllers\Api\V1\Catalog\ItemController;
use App\Http\Controllers\Api\V1\Insights\DashboardCardController;
use App\Http\Controllers\Api\V1\Insights\DashboardController;
use App\Http\Controllers\Api\V1\Insights\ExportController;
use App\Http\Controllers\Api\V1\Insights\InsightController;
use App\Http\Controllers\Api\V1\Insights\InventoryDashboardController;
use App\Http\Controllers\Api\V1\Insights\NotificationController;
use App\Http\Controllers\Api\V1\Insights\ReportController;
use App\Http\Controllers\Api\V1\Insights\SavedReportController;
use App\Http\Controllers\Api\V1\Payments\CollectionController;
use App\Http\Controllers\Api\V1\Payments\PaymentController;
use App\Http\Controllers\Api\V1\Settings\RoleController;
use App\Http\Controllers\Api\V1\Settings\SettingsController;
use App\Http\Controllers\Api\V1\Stock\StockController;
use App\Http\Controllers\Api\V1\Trade\DocumentController;
use App\Http\Controllers\Api\V1\Trade\PartyController;
use App\Http\Middleware\SetTenant;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->middleware('throttle:api')->group(function () {
    Route::post('auth/register', [AuthController::class, 'register'])->middleware('throttle:login');
    Route::post('auth/login', [AuthController::class, 'login'])->middleware('throttle:login');
    Route::get('public/pay/{token}', [CollectionController::class, 'publicLink'])->middleware('throttle:public');
    Route::post('webhooks/collections/{company}', [CollectionController::class, 'webhook'])->whereNumber('company')->middleware('throttle:public');

    Route::middleware(['auth:sanctum', SetTenant::class])->group(function () {
        Route::get('auth/me', [AuthController::class, 'me']);
        Route::post('auth/logout', [AuthController::class, 'logout']);
        Route::put('auth/password', [SettingsController::class, 'changePassword']);

        Route::get('dashboard', [DashboardController::class, 'today']);
        Route::get('dashboard/branches', [DashboardController::class, 'branches'])->middleware('perm:reports.view');
        Route::get('dashboard/setup', [DashboardController::class, 'setup']);
        Route::get('dashboard/inventory', InventoryDashboardController::class)->middleware('perm:stock.analytics');
        Route::get('dashboard/cards', [DashboardCardController::class, 'index']);
        Route::get('dashboard/cards/{card}', [DashboardCardController::class, 'show']);
        Route::post('exports', ExportController::class)->middleware('throttle:30,1');
        Route::get('action-centre', [DashboardController::class, 'actionCentre']);
        Route::get('search', [DashboardController::class, 'search']);
        Route::get('warehouses', [StockController::class, 'warehouses']);
        Route::get('branches', [StockController::class, 'branches']);

        Route::middleware('perm:items.view')->group(function () {
            Route::get('items', [ItemController::class, 'index']);
            Route::get('items/categories', [ItemController::class, 'categories']);
            Route::get('items/{id}', [ItemController::class, 'show'])->whereNumber('id');
            Route::get('items/{id}/ledger', [ItemController::class, 'ledger'])->whereNumber('id');
            Route::get('batches', [ItemController::class, 'batches']);
            Route::get('price-lists', [ItemController::class, 'priceLists']);
        });
        Route::post('items', [ItemController::class, 'store'])->middleware('perm:items.create');
        Route::put('items/{id}', [ItemController::class, 'update'])->whereNumber('id')->middleware('perm:items.edit');
        Route::post('price-lists', [ItemController::class, 'savePriceList'])->middleware('perm:items.create');
        Route::put('price-lists/{id}', [ItemController::class, 'savePriceList'])->whereNumber('id')->middleware('perm:items.edit');

        Route::middleware('perm:stock.view')->group(function () {
            Route::get('stock', [StockController::class, 'balances']);
            Route::get('stock-orders', [StockController::class, 'orders']);
            Route::get('stock-orders/{id}', [StockController::class, 'order'])->whereNumber('id');
        });
        Route::post('stock-orders', [StockController::class, 'createOrder'])->middleware('perm:stock.create');
        Route::post('stock-orders/{id}/post', [StockController::class, 'postCount'])->whereNumber('id')->middleware('perm:stock.edit');

        // Party and document permissions depend on the side (sales/purchases): checked in the controllers.
        Route::get('parties', [PartyController::class, 'index']);
        Route::get('parties/{id}', [PartyController::class, 'show'])->whereNumber('id');
        Route::get('parties/{id}/activity', [PartyController::class, 'activity'])->whereNumber('id');
        Route::post('parties', [PartyController::class, 'save']);
        Route::put('parties/{id}', [PartyController::class, 'save'])->whereNumber('id');

        Route::get('documents', [DocumentController::class, 'index']);
        Route::post('documents', [DocumentController::class, 'store']);
        Route::get('documents/summary', [DocumentController::class, 'summary']);
        Route::get('documents/{id}', [DocumentController::class, 'show'])->whereNumber('id');
        Route::post('documents/{id}/cancel', [DocumentController::class, 'cancel'])->whereNumber('id');
        Route::put('documents/{id}/progress', [DocumentController::class, 'progress'])->whereNumber('id');
        Route::get('documents/{id}/activity', [DocumentController::class, 'activity'])->whereNumber('id');
        Route::get('documents/{id}/match', [DocumentController::class, 'match'])->whereNumber('id');
        Route::post('documents/{id}/approve', [DocumentController::class, 'approve'])->whereNumber('id')->middleware('perm:approve');
        Route::post('documents/{id}/reject', [DocumentController::class, 'reject'])->whereNumber('id')->middleware('perm:approve');
        Route::post('documents/{id}/payment-link', [CollectionController::class, 'createLink'])->whereNumber('id')->middleware('perm:sales.create');
        Route::get('reorder', [DocumentController::class, 'reorder'])->middleware('perm:purchases.view');

        Route::get('payments', [PaymentController::class, 'index']);
        Route::post('payments', [PaymentController::class, 'store']);
        Route::get('payments/summary', [PaymentController::class, 'summary']);
        Route::get('payments/{id}', [PaymentController::class, 'show'])->whereNumber('id');
        Route::post('payments/{id}/cancel', [PaymentController::class, 'cancel'])->whereNumber('id');

        Route::middleware('perm:accounts.view')->group(function () {
            Route::get('accounts/overview', [AccountsController::class, 'overview'])->middleware('perm:accounts.analytics');
            Route::get('accounts/expenses', [AccountsController::class, 'expenses']);
            Route::get('accounts/gst', [AccountsController::class, 'gst']);
            Route::get('accounts/valuation', [AccountsController::class, 'valuation']);
            Route::get('accounts/tally', [AccountsController::class, 'tally']);
            Route::get('collections', [CollectionController::class, 'index']);
            Route::get('collections/summary', [CollectionController::class, 'summary'])->middleware('perm:accounts.analytics');
            Route::get('leaks', [InsightController::class, 'leaks']);
        });
        Route::post('accounts/expenses', [AccountsController::class, 'saveExpense'])->middleware('perm:accounts.create');
        Route::put('accounts/expenses/{id}', [AccountsController::class, 'saveExpense'])->whereNumber('id')->middleware('perm:accounts.edit');
        Route::delete('accounts/expenses/{id}', [AccountsController::class, 'deleteExpense'])->whereNumber('id')->middleware('perm:accounts.delete');
        Route::post('collections/{id}/match', [CollectionController::class, 'match'])->whereNumber('id')->middleware('perm:accounts.edit');
        Route::get('day-close', [InsightController::class, 'dayClose'])->middleware('perm:accounts.create');
        Route::post('day-close', [InsightController::class, 'closeDay'])->middleware('perm:accounts.create');

        Route::middleware('perm:notifications.view')->group(function () {
            Route::get('notifications', [NotificationController::class, 'index']);
            Route::post('notifications/dismiss', [NotificationController::class, 'dismiss']);
        });

        Route::get('decisions', [InsightController::class, 'decisions'])->middleware('perm:reports.view');
        Route::post('decisions', [InsightController::class, 'decide'])->middleware('perm:reports.view');
        Route::get('trust-score', [InsightController::class, 'trust'])->middleware('perm:reports.view');
        Route::get('missions', [InsightController::class, 'missions']);
        Route::get('missions/assignees', [InsightController::class, 'assignees'])->middleware('perm:approve');
        Route::post('missions', [InsightController::class, 'saveMission']);
        Route::put('missions/{id}', [InsightController::class, 'saveMission'])->whereNumber('id');
        Route::middleware('perm:reports.*')->group(function () {
            Route::get('reports', [ReportController::class, 'index']);
            Route::get('reports/saved', [SavedReportController::class, 'index']);
            Route::get('reports/saved/options', [SavedReportController::class, 'options']);
            Route::post('reports/saved', [SavedReportController::class, 'store'])->middleware('perm:reports.create');
            Route::get('reports/saved/{id}/download', [SavedReportController::class, 'download'])->whereNumber('id')->middleware('perm:reports.export');
            Route::post('reports/saved/{id}/share', [SavedReportController::class, 'share'])->whereNumber('id')->middleware(['perm:reports.export', 'throttle:10,1']);
            Route::delete('reports/saved/{id}', [SavedReportController::class, 'destroy'])->whereNumber('id')->middleware('perm:reports.delete');
            Route::get('reports/{report}', [ReportController::class, 'show']);
        });

        Route::middleware('perm:settings.manage')->group(function () {
            Route::put('settings/company', [SettingsController::class, 'updateCompany']);
            Route::get('settings/payments', [CollectionController::class, 'setup']);
            Route::get('settings/plan', [SettingsController::class, 'plan']);
            Route::get('settings/activity', [SettingsController::class, 'activity']);
            Route::post('settings/import/{kind}', [SettingsController::class, 'import']);
            Route::post('warehouses', [StockController::class, 'saveWarehouse']);
            Route::put('warehouses/{id}', [StockController::class, 'saveWarehouse'])->whereNumber('id');
            Route::post('branches', [StockController::class, 'saveBranch']);
            Route::put('branches/{id}', [StockController::class, 'saveBranch'])->whereNumber('id');
        });
        Route::middleware('perm:users.manage')->group(function () {
            Route::get('settings/users', [SettingsController::class, 'users']);
            Route::post('settings/users', [SettingsController::class, 'saveUser']);
            Route::put('settings/users/{id}', [SettingsController::class, 'saveUser'])->whereNumber('id');
            Route::get('settings/roles', [RoleController::class, 'index']);
            Route::post('settings/roles', [RoleController::class, 'save']);
            Route::put('settings/roles/{id}', [RoleController::class, 'save'])->whereNumber('id');
            Route::delete('settings/roles/{id}', [RoleController::class, 'destroy'])->whereNumber('id');
            Route::put('settings/roles/builtin/{key}', [RoleController::class, 'saveBuiltin'])->whereAlpha('key');
            Route::delete('settings/roles/builtin/{key}', [RoleController::class, 'resetBuiltin'])->whereAlpha('key');
        });
    });
});
