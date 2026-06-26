<?php

class OrdersController
{
    private const ORDER_STATUSES = ['pending', 'approved', 'processing', 'packed', 'shipped', 'delivered', 'cancelled'];
    private const PAYMENT_METHODS = ['credit_card', 'visa', 'mastercard', 'mobile_money', 'bank_transfer', 'paypal'];

    public static array $checkoutSchema = [
        'items'            => ['type' => 'array', 'min' => 1],
        'shipping_address' => ['type' => 'string', 'min' => 3],
        'payment_method'   => ['type' => 'enum', 'values' => self::PAYMENT_METHODS],
        'coupon_code'      => ['type' => 'string', 'optional' => true],
        'notes'            => ['type' => 'string', 'optional' => true],
    ];

    public static array $updateStatusSchema = [
        'order_status'    => ['type' => 'enum', 'values' => self::ORDER_STATUSES, 'optional' => true],
        'payment_status'  => ['type' => 'enum', 'values' => ['unpaid', 'paid', 'refunded'], 'optional' => true],
        'tracking_number' => ['type' => 'string', 'optional' => true],
    ];

    private static function genOrderNumber(): string
    {
        $stamp = date('Ymd');
        $rand = random_int(1000, 9999);
        return "IMPX-$stamp-$rand";
    }

    private static function getCustomerId(int $userId): ?int
    {
        $row = Database::one('SELECT id FROM customers WHERE user_id = ?', [$userId]);
        return $row ? (int) $row['id'] : null;
    }

    public static function checkout(Request $req): void
    {
        $b = $req->body;
        $items = $b['items'];
        $customerId = self::getCustomerId((int) $req->user['id']);
        if (!$customerId) {
            throw ApiError::badRequest('Only customers can place orders');
        }

        // Validate each item shape (the Node Zod schema validates nested items).
        foreach ($items as $item) {
            if (!isset($item['product_id'], $item['quantity'])
                || (int) $item['quantity'] <= 0) {
                throw ApiError::badRequest('Validation failed', [['field' => 'items', 'message' => 'Invalid item']]);
            }
        }

        Database::begin();
        try {
            $subtotal = 0;
            $lineItems = [];
            foreach ($items as $item) {
                $product = Database::one('SELECT * FROM products WHERE id = ? FOR UPDATE', [(int) $item['product_id']]);
                if (!$product) {
                    throw ApiError::badRequest("Product {$item['product_id']} not found");
                }
                if (!$product['is_available']) {
                    throw ApiError::badRequest("{$product['name']} is not available");
                }
                if ((int) $product['stock_quantity'] < (int) $item['quantity']) {
                    throw ApiError::badRequest("Insufficient stock for {$product['name']} (available: {$product['stock_quantity']})");
                }
                $lineTotal = (float) $product['unit_price'] * (int) $item['quantity'];
                $subtotal += $lineTotal;
                $lineItems[] = [
                    'product'    => $product,
                    'quantity'   => (int) $item['quantity'],
                    'unit_price' => (float) $product['unit_price'],
                    'line_total' => $lineTotal,
                ];
            }

            $discount = 0;
            $couponId = null;
            if (!empty($b['coupon_code'])) {
                $coupon = Database::one(
                    "SELECT * FROM coupons WHERE code = ? AND is_active = TRUE
                     AND (expires_at IS NULL OR expires_at > NOW())",
                    [$b['coupon_code']]
                );
                if (!$coupon) {
                    throw ApiError::badRequest('Invalid or expired coupon');
                }
                if ($coupon['usage_limit'] && (int) $coupon['used_count'] >= (int) $coupon['usage_limit']) {
                    throw ApiError::badRequest('Coupon usage limit reached');
                }
                if ((float) $coupon['min_order_total'] > $subtotal) {
                    throw ApiError::badRequest('Order total does not meet coupon minimum');
                }
                $discount = $coupon['discount_type'] === 'percent'
                    ? ($subtotal * (float) $coupon['discount_value']) / 100
                    : (float) $coupon['discount_value'];
                $discount = min($discount, $subtotal);
                $couponId = (int) $coupon['id'];
                Database::execute('UPDATE coupons SET used_count = used_count + 1 WHERE id = ?', [$couponId]);
            }

            $total = $subtotal - $discount;
            $orderNumber = self::genOrderNumber();
            $orderId = Database::insert(
                'INSERT INTO orders (order_number, customer_id, coupon_id, subtotal, discount, total,
                  shipping_address, payment_method, notes)
                 VALUES (?,?,?,?,?,?,?,?,?)',
                [$orderNumber, $customerId, $couponId, $subtotal, $discount, $total,
                    $b['shipping_address'], $b['payment_method'], $b['notes'] ?? null]
            );

            foreach ($lineItems as $li) {
                Database::execute(
                    'INSERT INTO order_items (order_id, product_id, product_name, quantity, unit_price, line_total)
                     VALUES (?,?,?,?,?,?)',
                    [$orderId, $li['product']['id'], $li['product']['name'], $li['quantity'], $li['unit_price'], $li['line_total']]
                );
                Database::execute('UPDATE products SET stock_quantity = stock_quantity - ? WHERE id = ?',
                    [$li['quantity'], $li['product']['id']]);
                Database::execute(
                    'UPDATE inventory SET quantity_on_hand = quantity_on_hand - ?, updated_at = NOW() WHERE product_id = ?',
                    [$li['quantity'], $li['product']['id']]);
                Database::execute(
                    "INSERT INTO stock_movements (product_id, movement_type, quantity, reference, created_by)
                     VALUES (?, 'outgoing', ?, ?, ?)",
                    [$li['product']['id'], $li['quantity'], $orderNumber, $req->user['id']]);
            }

            Database::execute(
                "INSERT INTO payments (order_id, amount, method, status) VALUES (?, ?, ?, 'pending')",
                [$orderId, $total, $b['payment_method']]);

            Database::execute('UPDATE customers SET loyalty_points = loyalty_points + ? WHERE id = ?',
                [(int) floor($total / 1000), $customerId]);

            Database::commit();
        } catch (Throwable $e) {
            Database::rollback();
            throw $e;
        }

        $order = Database::one('SELECT * FROM orders WHERE id = ?', [$orderId]);

        notifyRoles(['admin', 'sales_manager'], [
            'type'    => 'new_order',
            'title'   => 'New order received',
            'message' => "Order {$order['order_number']} placed ({$order['total']} RWF).",
        ]);
        notify(['userId' => $req->user['id'], 'type' => 'new_order', 'title' => 'Order placed',
            'message' => "Your order {$order['order_number']} has been received."]);
        logAudit(['userId' => $req->user['id'], 'action' => 'checkout', 'entity' => 'order', 'entityId' => $order['id'], 'ip' => $req->ip]);

        Response::json(['data' => $order], 201);
    }

    public static function listOrders(Request $req): void
    {
        $q = $req->query;
        $page = max(1, (int) ($q['page'] ?? 1));
        $limit = min(100, (int) ($q['limit'] ?? 20) ?: 20);
        $offset = ($page - 1) * $limit;

        $conditions = [];
        $params = [];
        if ($req->user['role'] === 'customer') {
            $params[] = self::getCustomerId((int) $req->user['id']);
            $conditions[] = 'o.customer_id = ?';
        }
        if (!empty($q['status'])) {
            $params[] = $q['status'];
            $conditions[] = 'o.order_status = ?';
        }
        if (!empty($q['search'])) {
            $params[] = '%' . $q['search'] . '%';
            $params[] = '%' . $q['search'] . '%';
            $conditions[] = '(o.order_number LIKE ? OR c.full_name LIKE ?)';
        }
        $where = $conditions ? 'WHERE ' . implode(' AND ', $conditions) : '';

        $countRow = Database::one(
            "SELECT COUNT(*) AS total FROM orders o LEFT JOIN customers c ON c.id = o.customer_id $where",
            $params
        );
        $total = (int) $countRow['total'];

        $rows = Database::query(
            "SELECT o.*, c.full_name AS customer_name, c.email AS customer_email,
                    (SELECT COUNT(*) FROM order_items oi WHERE oi.order_id = o.id) AS item_count
             FROM orders o LEFT JOIN customers c ON c.id = o.customer_id
             $where ORDER BY o.created_at DESC LIMIT $limit OFFSET $offset",
            $params
        );
        Response::json([
            'data' => $rows,
            'pagination' => ['page' => $page, 'limit' => $limit, 'total' => $total, 'pages' => (int) ceil($total / $limit)],
        ]);
    }

    public static function getOrder(Request $req): void
    {
        $order = Database::one(
            'SELECT o.*, c.full_name AS customer_name, c.email AS customer_email, c.phone AS customer_phone, c.user_id
             FROM orders o LEFT JOIN customers c ON c.id = o.customer_id WHERE o.id = ?',
            [$req->params['id']]
        );
        if (!$order) {
            throw ApiError::notFound('Order not found');
        }
        if ($req->user['role'] === 'customer' && (int) $order['user_id'] !== (int) $req->user['id']) {
            throw ApiError::forbidden();
        }
        $items = Database::query('SELECT * FROM order_items WHERE order_id = ?', [$order['id']]);
        $payments = Database::query('SELECT * FROM payments WHERE order_id = ? ORDER BY created_at', [$order['id']]);
        $shipments = Database::query('SELECT * FROM shipments WHERE order_id = ? ORDER BY created_at', [$order['id']]);
        Response::json(['data' => array_merge($order, ['items' => $items, 'payments' => $payments, 'shipments' => $shipments])]);
    }

    public static function updateOrderStatus(Request $req): void
    {
        $b = $req->body;
        Database::execute(
            'UPDATE orders SET
               order_status = COALESCE(?, order_status),
               payment_status = COALESCE(?, payment_status),
               tracking_number = COALESCE(?, tracking_number),
               updated_at = NOW()
             WHERE id = ?',
            [$b['order_status'] ?? null, $b['payment_status'] ?? null, $b['tracking_number'] ?? null, $req->params['id']]
        );
        $order = Database::one('SELECT * FROM orders WHERE id = ?', [$req->params['id']]);
        if (!$order) {
            throw ApiError::notFound('Order not found');
        }

        if (($b['payment_status'] ?? null) === 'paid') {
            Database::execute("UPDATE payments SET status = 'completed', paid_at = NOW() WHERE order_id = ?", [$order['id']]);
        }
        $cust = Database::one('SELECT user_id FROM customers WHERE id = ?', [$order['customer_id']]);
        if ($cust && $cust['user_id']) {
            notify(['userId' => $cust['user_id'], 'type' => 'shipment', 'title' => 'Order update',
                'message' => "Order {$order['order_number']} is now {$order['order_status']} (payment: {$order['payment_status']})."]);
        }
        logAudit(['userId' => $req->user['id'], 'action' => 'update_order', 'entity' => 'order', 'entityId' => $order['id'],
            'metadata' => ['order_status' => $b['order_status'] ?? null, 'payment_status' => $b['payment_status'] ?? null], 'ip' => $req->ip]);
        Response::json(['data' => $order]);
    }

    public static function approveOrder(Request $req): void
    {
        $count = Database::execute(
            "UPDATE orders SET order_status = 'approved', updated_at = NOW() WHERE id = ?", [$req->params['id']]);
        $row = Database::one('SELECT * FROM orders WHERE id = ?', [$req->params['id']]);
        if (!$row) {
            throw ApiError::notFound('Order not found');
        }
        logAudit(['userId' => $req->user['id'], 'action' => 'approve_order', 'entity' => 'order', 'entityId' => $req->params['id'], 'ip' => $req->ip]);
        Response::json(['data' => $row]);
    }

    public static function rejectOrder(Request $req): void
    {
        Database::begin();
        try {
            $existing = Database::one('SELECT id FROM orders WHERE id = ?', [$req->params['id']]);
            if (!$existing) {
                throw ApiError::notFound('Order not found');
            }
            Database::execute(
                "UPDATE orders SET order_status = 'cancelled', updated_at = NOW() WHERE id = ?", [$req->params['id']]);
            $items = Database::query('SELECT * FROM order_items WHERE order_id = ?', [$req->params['id']]);
            foreach ($items as $it) {
                if ($it['product_id']) {
                    Database::execute('UPDATE products SET stock_quantity = stock_quantity + ? WHERE id = ?', [$it['quantity'], $it['product_id']]);
                    Database::execute('UPDATE inventory SET quantity_on_hand = quantity_on_hand + ? WHERE product_id = ?', [$it['quantity'], $it['product_id']]);
                }
            }
            Database::commit();
        } catch (Throwable $e) {
            Database::rollback();
            throw $e;
        }
        $order = Database::one('SELECT * FROM orders WHERE id = ?', [$req->params['id']]);
        logAudit(['userId' => $req->user['id'], 'action' => 'reject_order', 'entity' => 'order', 'entityId' => $req->params['id'], 'ip' => $req->ip]);
        Response::json(['data' => $order]);
    }
}
