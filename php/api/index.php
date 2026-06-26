<?php

/**
 * Front controller for the Impexcor Coffee API (XAMPP / Apache + PHP 8).
 *
 * All /impexcor/api/* requests are routed here by .htaccess. It wires up the
 * router, middleware (auth, authorize, validate), CORS and JSON error handling
 * — the PHP equivalent of the Node `app.js` + `routes/index.js`.
 */

declare(strict_types=1);

error_reporting(E_ALL);
ini_set('display_errors', '0');

$root = __DIR__;
$GLOBALS['config'] = require $root . '/config.php';

// --- Load framework + controllers (no Composer). ---------------------------
foreach ([
    'ApiError', 'Request', 'Response', 'Validator', 'Jwt', 'Database',
    'Auth', 'Helpers', 'QrCode', 'PdfGenerator', 'ExcelExport', 'Router',
] as $cls) {
    require $root . '/src/' . $cls . '.php';
}
foreach (glob($root . '/src/Controllers/*.php') as $file) {
    require $file;
}

// --- CORS ------------------------------------------------------------------
$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
$allowed = array_map('trim', explode(',', (string) ($GLOBALS['config']['client_url'] ?? '')));
if ($origin !== '' && (in_array($origin, $allowed, true) || in_array('*', $allowed, true))) {
    header('Access-Control-Allow-Origin: ' . $origin);
    header('Vary: Origin');
}
header('Access-Control-Allow-Credentials: true');
header('Access-Control-Allow-Methods: GET, POST, PUT, PATCH, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization');

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'OPTIONS') {
    http_response_code(204);
    exit;
}

// --- Middleware factories --------------------------------------------------
$auth = fn(): callable => Auth::authenticate();
$can = fn(string ...$roles): callable => Auth::authorize(...$roles);

$router = new Router();

// Health check
$router->get('/health', [fn(Request $r) => Response::json(['status' => 'ok', 'service' => 'impexcor-api'])]);

// --- Auth ------------------------------------------------------------------
$router->post('/auth/register', [validate(AuthController::$registerSchema), [AuthController::class, 'register']]);
$router->post('/auth/login', [validate(AuthController::$loginSchema), [AuthController::class, 'login']]);
$router->get('/auth/me', [$auth(), [AuthController::class, 'me']]);
$router->get('/auth/verify/:token', [[AuthController::class, 'verifyEmail']]);
$router->post('/auth/forgot-password', [validate(AuthController::$forgotSchema), [AuthController::class, 'forgotPassword']]);
$router->post('/auth/reset-password', [validate(AuthController::$resetSchema), [AuthController::class, 'resetPassword']]);
$router->post('/auth/change-password', [$auth(), validate(AuthController::$changePasswordSchema), [AuthController::class, 'changePassword']]);

// --- Users (note: /users/me before /users/:id) -----------------------------
$router->put('/users/me', [$auth(), validate(UsersController::$updateProfileSchema), [UsersController::class, 'updateProfile']]);
$router->get('/users', [$auth(), $can('admin'), [UsersController::class, 'listUsers']]);
$router->post('/users', [$auth(), $can('admin'), validate(UsersController::$createUserSchema), [UsersController::class, 'createUser']]);
$router->get('/users/:id', [$auth(), $can('admin'), [UsersController::class, 'getUser']]);
$router->put('/users/:id', [$auth(), $can('admin'), validate(UsersController::$updateUserSchema), [UsersController::class, 'updateUser']]);
$router->delete('/users/:id', [$auth(), $can('admin'), [UsersController::class, 'deleteUser']]);

// --- Categories ------------------------------------------------------------
$router->get('/categories', [[CategoriesController::class, 'listCategories']]);
$router->post('/categories', [$auth(), $can('admin'), validate(CategoriesController::$categorySchema), [CategoriesController::class, 'createCategory']]);
$router->put('/categories/:id', [$auth(), $can('admin'), [CategoriesController::class, 'updateCategory']]);
$router->delete('/categories/:id', [$auth(), $can('admin'), [CategoriesController::class, 'deleteCategory']]);

// --- Products (+ nested trace & reviews) -----------------------------------
$router->get('/products', [[ProductsController::class, 'listProducts']]);
$router->get('/products/:id', [[ProductsController::class, 'getProduct']]);
$router->get('/products/:productId/trace', [[ImpexcorController::class, 'traceProduct']]);
$router->get('/products/:productId/reviews', [[ReviewsController::class, 'listProductReviews']]);
$router->post('/products/:productId/reviews', [$auth(), validate(ReviewsController::$reviewSchema), [ReviewsController::class, 'createReview']]);
$router->post('/products', [$auth(), $can('admin'), validate(ProductsController::$productSchema), [ProductsController::class, 'createProduct']]);
$router->put('/products/:id', [$auth(), $can('admin'), validate(ProductsController::updateProductSchema()), [ProductsController::class, 'updateProduct']]);
$router->delete('/products/:id', [$auth(), $can('admin'), [ProductsController::class, 'deleteProduct']]);

// --- Orders (+ invoice & qr from ReportsController) -------------------------
$router->get('/orders', [$auth(), [OrdersController::class, 'listOrders']]);
$router->post('/orders/checkout', [$auth(), validate(OrdersController::$checkoutSchema), [OrdersController::class, 'checkout']]);
$router->get('/orders/:id', [$auth(), [OrdersController::class, 'getOrder']]);
$router->get('/orders/:id/invoice', [$auth(), [ReportsController::class, 'orderInvoicePdf']]);
$router->get('/orders/:id/qrcode', [$auth(), [ReportsController::class, 'orderQrCode']]);
$router->patch('/orders/:id/status', [$auth(), $can('admin', 'sales_manager', 'warehouse_manager'), validate(OrdersController::$updateStatusSchema), [OrdersController::class, 'updateOrderStatus']]);
$router->post('/orders/:id/approve', [$auth(), $can('admin', 'sales_manager'), [OrdersController::class, 'approveOrder']]);
$router->post('/orders/:id/reject', [$auth(), $can('admin', 'sales_manager'), [OrdersController::class, 'rejectOrder']]);

// --- Inventory -------------------------------------------------------------
$invGuard = [$auth(), $can('admin', 'warehouse_manager')];
$router->get('/inventory', [...$invGuard, [InventoryController::class, 'listInventory']]);
$router->get('/inventory/low-stock', [...$invGuard, [InventoryController::class, 'getLowStock']]);
$router->get('/inventory/movements', [...$invGuard, [InventoryController::class, 'listMovements']]);
$router->put('/inventory/:productId', [...$invGuard, validate(InventoryController::$updateInventorySchema), [InventoryController::class, 'updateInventory']]);
$router->post('/inventory/:productId/movements', [...$invGuard, validate(InventoryController::$stockMovementSchema), [InventoryController::class, 'recordMovement']]);

// --- Customers -------------------------------------------------------------
$custGuard = [$auth(), $can('admin', 'sales_manager')];
$router->get('/customers', [...$custGuard, [CustomersController::class, 'listCustomers']]);
$router->get('/customers/:id', [...$custGuard, [CustomersController::class, 'getCustomer']]);

// --- Coupons ---------------------------------------------------------------
$router->get('/coupons/validate/:code', [[CouponsController::class, 'validateCoupon']]);
$router->get('/coupons', [$auth(), $can('admin'), [CouponsController::class, 'listCoupons']]);
$router->post('/coupons', [$auth(), $can('admin'), validate(CouponsController::$couponSchema), [CouponsController::class, 'createCoupon']]);
$router->delete('/coupons/:id', [$auth(), $can('admin'), [CouponsController::class, 'deleteCoupon']]);

// --- Reviews & wishlist ----------------------------------------------------
$router->get('/reviews/wishlist', [$auth(), [ReviewsController::class, 'listWishlist']]);
$router->post('/reviews/wishlist/:productId', [$auth(), [ReviewsController::class, 'addWishlist']]);
$router->delete('/reviews/wishlist/:productId', [$auth(), [ReviewsController::class, 'removeWishlist']]);
$router->delete('/reviews/:id', [$auth(), $can('admin'), [ReviewsController::class, 'deleteReview']]);

// --- Notifications ---------------------------------------------------------
$router->get('/notifications', [$auth(), [NotificationsController::class, 'listNotifications']]);
$router->patch('/notifications/read-all', [$auth(), [NotificationsController::class, 'markAllRead']]);
$router->patch('/notifications/:id/read', [$auth(), [NotificationsController::class, 'markRead']]);

// --- Impexcor (stations / farmers / batches / sustainability) --------------
$staff = $can('admin', 'warehouse_manager', 'sales_manager');
$router->get('/impexcor/sustainability', [[ImpexcorController::class, 'sustainabilityReport']]);
$router->get('/impexcor/stations', [[ImpexcorController::class, 'listStations']]);
$router->post('/impexcor/stations', [$auth(), $can('admin', 'warehouse_manager'), validate(ImpexcorController::$stationSchema), [ImpexcorController::class, 'createStation']]);
$router->put('/impexcor/stations/:id', [$auth(), $can('admin', 'warehouse_manager'), [ImpexcorController::class, 'updateStation']]);
$router->delete('/impexcor/stations/:id', [$auth(), $can('admin'), [ImpexcorController::class, 'deleteStation']]);
$router->get('/impexcor/farmers', [$auth(), $staff, [ImpexcorController::class, 'listFarmers']]);
$router->post('/impexcor/farmers', [$auth(), $can('admin', 'warehouse_manager'), validate(ImpexcorController::$farmerSchema), [ImpexcorController::class, 'createFarmer']]);
$router->put('/impexcor/farmers/:id', [$auth(), $can('admin', 'warehouse_manager'), [ImpexcorController::class, 'updateFarmer']]);
$router->delete('/impexcor/farmers/:id', [$auth(), $can('admin'), [ImpexcorController::class, 'deleteFarmer']]);
$router->get('/impexcor/batches', [$auth(), $staff, [ImpexcorController::class, 'listBatches']]);
$router->post('/impexcor/batches', [$auth(), $can('admin', 'warehouse_manager'), validate(ImpexcorController::$batchSchema), [ImpexcorController::class, 'createBatch']]);
$router->put('/impexcor/batches/:id', [$auth(), $can('admin', 'warehouse_manager'), [ImpexcorController::class, 'updateBatch']]);
$router->delete('/impexcor/batches/:id', [$auth(), $can('admin'), [ImpexcorController::class, 'deleteBatch']]);

// --- Reports ---------------------------------------------------------------
$repGuard = [$auth(), $can('admin', 'sales_manager')];
$router->get('/reports/dashboard', [...$repGuard, [ReportsController::class, 'dashboard']]);
$router->get('/reports/sales', [...$repGuard, [ReportsController::class, 'salesReport']]);
$router->get('/reports/sales/export/excel', [...$repGuard, [ReportsController::class, 'exportSalesExcel']]);
$router->get('/reports/sales/export/pdf', [...$repGuard, [ReportsController::class, 'exportSalesPdf']]);
$router->get('/reports/audit-logs', [$auth(), $can('admin'), [ReportsController::class, 'listAuditLogs']]);

// --- Dispatch + error handling ---------------------------------------------
$req = Request::capture();
try {
    $router->dispatch($req);
} catch (StopResponse $e) {
    // Normal terminal response.
} catch (ApiError $e) {
    if (!headers_sent()) {
        http_response_code($e->statusCode);
        header('Content-Type: application/json; charset=utf-8');
    }
    $body = ['error' => $e->getMessage()];
    if ($e->details !== null) {
        $body['details'] = $e->details;
    }
    echo json_encode($body);
} catch (Throwable $e) {
    error_log('Unhandled error: ' . $e->getMessage() . ' @ ' . $e->getFile() . ':' . $e->getLine());
    if (!headers_sent()) {
        http_response_code(500);
        header('Content-Type: application/json; charset=utf-8');
    }
    echo json_encode(['error' => 'Internal server error']);
}
