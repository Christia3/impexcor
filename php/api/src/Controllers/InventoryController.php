<?php

class InventoryController
{
    public static array $updateInventorySchema = [
        'minimum_stock'      => ['type' => 'int', 'min' => 0, 'optional' => true],
        'reorder_level'      => ['type' => 'int', 'min' => 0, 'optional' => true],
        'warehouse_location' => ['type' => 'string', 'optional' => true],
    ];

    public static array $stockMovementSchema = [
        'movement_type' => ['type' => 'enum', 'values' => ['incoming', 'outgoing', 'adjustment']],
        'quantity'      => ['type' => 'int', 'min' => 1],
        'reference'     => ['type' => 'string', 'optional' => true],
        'note'          => ['type' => 'string', 'optional' => true],
    ];

    public static function listInventory(Request $req): void
    {
        $lowOnly = ($req->query['low'] ?? null) === 'true';
        $having = $lowOnly ? 'WHERE i.quantity_on_hand <= i.minimum_stock' : '';
        $rows = Database::query(
            "SELECT i.*, p.name AS product_name, p.unit_price, p.image_url,
                    (i.quantity_on_hand <= i.minimum_stock) AS is_low
             FROM inventory i JOIN products p ON p.id = i.product_id
             $having
             ORDER BY is_low DESC, p.name"
        );
        Response::json(['data' => $rows]);
    }

    public static function getLowStock(Request $req): void
    {
        $rows = Database::query(
            'SELECT i.*, p.name AS product_name FROM inventory i JOIN products p ON p.id = i.product_id
             WHERE i.quantity_on_hand <= i.minimum_stock ORDER BY i.quantity_on_hand ASC'
        );
        Response::json(['data' => $rows]);
    }

    public static function updateInventory(Request $req): void
    {
        $b = $req->body;
        Database::execute(
            'UPDATE inventory SET
               minimum_stock = COALESCE(?, minimum_stock),
               reorder_level = COALESCE(?, reorder_level),
               warehouse_location = COALESCE(?, warehouse_location),
               updated_at = NOW()
             WHERE product_id = ?',
            [$b['minimum_stock'] ?? null, $b['reorder_level'] ?? null, $b['warehouse_location'] ?? null, $req->params['productId']]
        );
        $row = Database::one('SELECT * FROM inventory WHERE product_id = ?', [$req->params['productId']]);
        if (!$row) {
            throw ApiError::notFound('Inventory record not found');
        }
        Response::json(['data' => $row]);
    }

    public static function recordMovement(Request $req): void
    {
        $productId = (int) $req->params['productId'];
        $b = $req->body;
        $movementType = $b['movement_type'];
        $quantity = (int) $b['quantity'];

        Database::begin();
        try {
            $product = Database::one('SELECT * FROM products WHERE id = ? FOR UPDATE', [$productId]);
            if (!$product) {
                throw ApiError::notFound('Product not found');
            }
            $delta = $movementType === 'outgoing' ? -$quantity : $quantity;
            if ((int) $product['stock_quantity'] + $delta < 0) {
                throw ApiError::badRequest('Insufficient stock for this movement');
            }
            Database::execute('UPDATE products SET stock_quantity = stock_quantity + ?, updated_at = NOW() WHERE id = ?', [$delta, $productId]);
            Database::execute('UPDATE inventory SET quantity_on_hand = quantity_on_hand + ?, updated_at = NOW() WHERE product_id = ?', [$delta, $productId]);
            Database::execute(
                'INSERT INTO stock_movements (product_id, movement_type, quantity, reference, note, created_by)
                 VALUES (?,?,?,?,?,?)',
                [$productId, $movementType, $quantity, $b['reference'] ?? null, $b['note'] ?? null, $req->user['id']]
            );
            Database::commit();
        } catch (Throwable $e) {
            Database::rollback();
            throw $e;
        }

        $result = Database::one('SELECT * FROM inventory WHERE product_id = ?', [$productId]);
        if ((int) $result['quantity_on_hand'] <= (int) $result['minimum_stock']) {
            notifyRoles(['admin', 'warehouse_manager'], [
                'type'    => 'low_inventory',
                'title'   => 'Low stock alert',
                'message' => "Product #$productId is at or below minimum stock ({$result['quantity_on_hand']}).",
            ]);
        }
        logAudit(['userId' => $req->user['id'], 'action' => "stock_$movementType", 'entity' => 'product', 'entityId' => $productId,
            'metadata' => ['quantity' => $quantity], 'ip' => $req->ip]);
        Response::json(['data' => $result], 201);
    }

    public static function listMovements(Request $req): void
    {
        $params = [];
        $where = '';
        if (!empty($req->query['product_id'])) {
            $params[] = $req->query['product_id'];
            $where = 'WHERE sm.product_id = ?';
        }
        $rows = Database::query(
            "SELECT sm.*, p.name AS product_name, u.full_name AS created_by_name
             FROM stock_movements sm
             JOIN products p ON p.id = sm.product_id
             LEFT JOIN users u ON u.id = sm.created_by
             $where ORDER BY sm.created_at DESC LIMIT 200",
            $params
        );
        Response::json(['data' => $rows]);
    }
}
