<?php
use App\Http\Controllers\{AuthController,PlatformController,UserController,DepartmentController,DashboardController,InventoryController,DispenseController,DonationController,SharingController,ReportController,MovementController,NotificationController,SyncController,AuditController};
use App\Http\Middleware\{RequirePermission as P,ActiveHospital};
use Illuminate\Support\Facades\Route;

// Session-based JSON API under /api (same-origin front-end; CSRF token via XSRF cookie).
Route::prefix('api')->group(function () {
    Route::get('csrf', fn () => response()->json(['token' => csrf_token()]));
    Route::get('ping', fn () => response()->json(['ok' => true, 'time' => now()->toIso8601String()])); // FR-37 connection bar
    Route::post('auth/hospital', [AuthController::class, 'hospital']);
    Route::post('auth/login', [AuthController::class, 'login'])->middleware('throttle:20,1');

    Route::middleware(['auth', ActiveHospital::class])->group(function () {
        Route::post('auth/logout', [AuthController::class, 'logout']);
        Route::get('auth/me', [AuthController::class, 'me']);

        // Platform administrator
        Route::middleware(P::class . ':HOSPITAL_MANAGE')->group(function () {
            Route::get('platform/hospitals', [PlatformController::class, 'index']);
            Route::post('platform/hospitals', [PlatformController::class, 'store']);
            Route::patch('platform/hospitals/{hospital}', [PlatformController::class, 'update']);
            Route::patch('platform/hospitals/{hospital}/status', [PlatformController::class, 'setStatus']);
        });

        // Hospital administration
        Route::middleware(P::class . ':USER_MANAGE')->group(function () {
            Route::get('users', [UserController::class, 'index']);
            Route::post('users', [UserController::class, 'store']);
            Route::patch('users/{id}', [UserController::class, 'update']);
            Route::put('users/{id}/permissions', [UserController::class, 'permissions']);
        });
        Route::get('departments', [DepartmentController::class, 'index'])->middleware(P::class . ':INVENTORY_VIEW,DEPARTMENT_MANAGE');
        Route::middleware(P::class . ':DEPARTMENT_MANAGE')->group(function () {
            Route::post('departments', [DepartmentController::class, 'store']);
            Route::patch('departments/{id}', [DepartmentController::class, 'update']);
        });

        Route::middleware(P::class . ':INVENTORY_VIEW')->group(function () {
            Route::get('dashboard', [DashboardController::class, 'show']);
            Route::get('inventory', [InventoryController::class, 'index']);
            Route::get('inventory/barcode/{code}', [InventoryController::class, 'barcode']);
            Route::get('inventory/{id}', [InventoryController::class, 'show'])->whereNumber('id');
        });
        Route::middleware(P::class . ':INVENTORY_EDIT')->group(function () {
            Route::post('inventory', [InventoryController::class, 'store']);
            Route::post('inventory/{id}/receive', [InventoryController::class, 'receive'])->whereNumber('id');
            Route::post('inventory/import', [InventoryController::class, 'import']);
            Route::get('inventory-export', [InventoryController::class, 'export']);
            Route::patch('inventory/{id}', [InventoryController::class, 'update']);
            Route::delete('inventory/{id}', [InventoryController::class, 'destroy']);
        });

        Route::middleware(P::class . ':DISPENSE')->group(function () {
            Route::get('dispense/batches', [DispenseController::class, 'batches']);
            Route::post('dispense', [DispenseController::class, 'store']);
        });
        Route::middleware(P::class . ':EMERGENCY_DISPENSE')->group(function () {
            Route::get('emergency/items', [DispenseController::class, 'emergencyList']);
            Route::post('emergency/dispense', [DispenseController::class, 'emergency']);
        });
        Route::post('sync', [SyncController::class, 'store'])->middleware(P::class . ':DISPENSE,EMERGENCY_DISPENSE');

        Route::middleware(P::class . ':DONATION_MANAGE')->group(function () {
            Route::get('donations', [DonationController::class, 'index']);
            Route::post('donations', [DonationController::class, 'store']);
            Route::post('donations/{id}/confirm', [DonationController::class, 'confirm']);
            Route::post('donations/{id}/reject', [DonationController::class, 'reject']);
        });

        Route::get('exchange', [SharingController::class, 'index'])->middleware(P::class . ':EXCHANGE_REQUEST,EXCHANGE_RESPOND');
        Route::post('exchange', [SharingController::class, 'store'])->middleware(P::class . ':EXCHANGE_REQUEST');
        Route::post('exchange/{id}/respond', [SharingController::class, 'respond'])->middleware(P::class . ':EXCHANGE_RESPOND');

        Route::get('movements', [MovementController::class, 'index'])->middleware(P::class . ':MOVEMENT_LOG_VIEW');
        Route::get('audit', [AuditController::class, 'index'])->middleware(P::class . ':AUDIT_VIEW');
        Route::get('reports/{type}', [ReportController::class, 'show'])->middleware(P::class . ':REPORT_VIEW');

        Route::get('notifications', [NotificationController::class, 'index']);
        Route::post('notifications/read-all', [NotificationController::class, 'readAll']);
        Route::post('notifications/{id}/read', [NotificationController::class, 'read']);
    });
});
