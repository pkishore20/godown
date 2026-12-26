<?php

use App\Http\Controllers\Api\V1\Accounts\AccountsController;
use App\Http\Controllers\Api\V1\Auth\AuthController;
use App\Http\Controllers\Api\V1\Catalog\ItemController;
use App\Http\Controllers\Api\V1\Insights\DashboardController;
use App\Http\Controllers\Api\V1\Insights\InsightController;
use App\Http\Controllers\Api\V1\Insights\ReportController;
use App\Http\Controllers\Api\V1\Payments\CollectionController;
use App\Http\Controllers\Api\V1\Payments\PaymentController;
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
        Route::middleware('perm:items.edit')->group(function () {
            Route::post('items', [ItemController::class, 'store']);
            Route::put('items/{id}', [ItemController::class, 'update'])->whereNumber('id');
            Route::post('price-lists', [ItemController::class, 'savePriceList']);
            Route::put('price-lists/{id}', [ItemController::class, 'savePriceList'])->whereNumber('id');
        });

        Route::middleware('perm:stock.view')->group(function () {
            Route::get('stock', [StockController::class, 'balances']);
            Route::get('stock-orders', [StockController::class, 'orders']);
            Route::get('stock-orders/{id}', [StockController::class, 'order'])->whereNumber('id');
        });
        Route::middleware('perm:stock.edit')->group(function () {
            Route::post('stock-orders', [StockController::class, 'createOrder']);
            Route::post('stock-orders/{id}/post', [StockController::class, 'postCount'])->whereNumber('id');
        });

        // Party and document permissions depend on the side (sales/purchases): checked in the controllers.
        Route::get('parties', [PartyController::class, 'index']);
        Route::get('parties/{id}', [PartyController::class, 'show'])->whereNumber('id');
        Route::post('parties', [PartyController::class, 'save']);
        Route::put('parties/{id}', [PartyController::class, 'save'])->whereNumber('id');

        Route::get('documents', [DocumentController::class, 'index']);
        Route::post('documents', [DocumentController::class, 'store']);
        Route::get('documents/{id}', [DocumentController::class, 'show'])->whereNumber('id');
        Route::post('documents/{id}/cancel', [DocumentController::class, 'cancel'])->whereNumber('id');
        Route::put('documents/{id}/progress', [DocumentController::class, 'progress'])->whereNumber('id');
        Route::get('documents/{id}/match', [DocumentController::class, 'match'])->whereNumber('id');
        Route::post('documents/{id}/approve', [DocumentController::class, 'approve'])->whereNumber('id')->middleware('perm:approve');
        Route::post('documents/{id}/reject', [DocumentController::class, 'reject'])->whereNumber('id')->middleware('perm:approve');
        Route::post('documents/{id}/payment-link', [CollectionController::class, 'createLink'])->whereNumber('id')->middleware('perm:sales.edit');
        Route::get('reorder', [DocumentController::class, 'reorder'])->middleware('perm:purchases.view');

        Route::get('payments', [PaymentController::class, 'index']);
        Route::post('payments', [PaymentController::class, 'store']);
        Route::get('payments/{id}', [PaymentController::class, 'show'])->whereNumber('id');
        Route::post('payments/{id}/cancel', [PaymentController::class, 'cancel'])->whereNumber('id');

        Route::middleware('perm:accounts.view')->group(function () {
            Route::get('accounts/overview', [AccountsController::class, 'overview']);
            Route::get('accounts/expenses', [AccountsController::class, 'expenses']);
            Route::get('accounts/gst', [AccountsController::class, 'gst']);
            Route::get('accounts/valuation', [AccountsController::class, 'valuation']);
            Route::get('accounts/tally', [AccountsController::class, 'tally']);
            Route::get('collections', [CollectionController::class, 'index']);
            Route::get('leaks', [InsightController::class, 'leaks']);
        });
        Route::middleware('perm:accounts.edit')->group(function () {
            Route::post('accounts/expenses', [AccountsController::class, 'saveExpense']);
            Route::put('accounts/expenses/{id}', [AccountsController::class, 'saveExpense'])->whereNumber('id');
            Route::delete('accounts/expenses/{id}', [AccountsController::class, 'deleteExpense'])->whereNumber('id');
            Route::post('collections/{id}/match', [CollectionController::class, 'match'])->whereNumber('id');
            Route::get('day-close', [InsightController::class, 'dayClose']);
            Route::post('day-close', [InsightController::class, 'closeDay']);
        });

        Route::get('decisions', [InsightController::class, 'decisions'])->middleware('perm:reports.view');
        Route::post('decisions', [InsightController::class, 'decide'])->middleware('perm:reports.view');
        Route::get('trust-score', [InsightController::class, 'trust'])->middleware('perm:reports.view');
        Route::get('missions', [InsightController::class, 'missions']);
        Route::get('missions/assignees', [InsightController::class, 'assignees'])->middleware('perm:approve');
        Route::post('missions', [InsightController::class, 'saveMission']);
        Route::put('missions/{id}', [InsightController::class, 'saveMission'])->whereNumber('id');
        Route::get('reports', [ReportController::class, 'index']);
        Route::get('reports/{report}', [ReportController::class, 'show']);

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
        });
    });
});
