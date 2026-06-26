<?php

class ProductsController
{
    // Columns accepted by create; update accepts the same set (partial).
    private const COLUMNS = [
        'name', 'coffee_type', 'category_id', 'origin_district', 'washing_station_id',
        'batch_id', 'process_type', 'roast_level', 'grade', 'description', 'weight_grams',
        'unit_price', 'stock_quantity', 'image_url', 'is_available', 'certification', 'cupping_score',
    ];

    public static array $productSchema = [
        'name'               => ['type' => 'string', 'min' => 2],
        'coffee_type'        => ['type' => 'string', 'optional' => true],
        'category_id'        => ['type' => 'int', 'optional' => true, 'nullable' => true],
        'origin_district'    => ['type' => 'string', 'optional' => true],
        'washing_station_id' => ['type' => 'int', 'optional' => true, 'nullable' => true],
        'batch_id'           => ['type' => 'int', 'optional' => true, 'nullable' => true],
        'process_type'       => ['type' => 'string', 'optional' => true],
        'roast_level'        => ['type' => 'string', 'optional' => true],
        'grade'              => ['type' => 'string', 'optional' => true],
        'description'        => ['type' => 'string', 'optional' => true],
        'weight_grams'       => ['type' => 'int', 'optional' => true],
        'unit_price'         => ['type' => 'number', 'min' => 0],
        'stock_quantity'     => ['type' => 'int', 'min' => 0, 'default' => 0],
        'image_url'          => ['type' => 'string', 'optional' => true],
        'is_available'       => ['type' => 'boolean', 'optional' => true],
        'certification'      => ['type' => 'string', 'optional' => true],
        'cupping_score'      => ['type' => 'number', 'optional' => true],
    ];

    // Partial schema for updates: every field optional.
    public static function updateProductSchema(): array
    {
        $schema = [];
        foreach (self::$productSchema as $field => $rules) {
            unset($rules['min'], $rules['default']);
            $rules['optional'] = true;
            $schema[$field] = $rules;
        }
        return $schema;
    }

    public static function listProducts(Request $req): void
    {
        $q = $req->query;
        $page = max(1, (int) ($q['page'] ?? 1));
        $limit = min(100, (int) ($q['limit'] ?? 12) ?: 12);
        $offset = ($page - 1) * $limit;

        $conditions = [];
        $params = [];
        $add = function (string $clause, $value) use (&$conditions, &$params) {
            $params[] = $value;
            $conditions[] = $clause;
        };

        if (!empty($q['search'])) {
            $params[] = '%' . $q['search'] . '%';
            $conditions[] = '(p.name LIKE ? OR p.description LIKE ? OR p.origin_district LIKE ?)';
            // duplicate the same value for the 3 placeholders
            $params[] = '%' . $q['search'] . '%';
            $params[] = '%' . $q['search'] . '%';
        }
        if (!empty($q['category_id'])) {
            $add('p.category_id = ?', (int) $q['category_id']);
        }
        if (!empty($q['coffee_type'])) {
            $add('p.coffee_type LIKE ?', '%' . $q['coffee_type'] . '%');
        }
        if (!empty($q['origin'])) {
            $add('p.origin_district LIKE ?', '%' . $q['origin'] . '%');
        }
        if (!empty($q['washing_station_id'])) {
            $add('p.washing_station_id = ?', (int) $q['washing_station_id']);
        }
        if (!empty($q['roast_level'])) {
            $add('p.roast_level LIKE ?', '%' . $q['roast_level'] . '%');
        }
        if (!empty($q['min_price'])) {
            $add('p.unit_price >= ?', (float) $q['min_price']);
        }
        if (!empty($q['max_price'])) {
            $add('p.unit_price <= ?', (float) $q['max_price']);
        }
        if (isset($q['available'])) {
            $add('p.is_available = ?', ($q['available'] === 'true' || $q['available'] === true) ? 1 : 0);
        }

        $where = $conditions ? 'WHERE ' . implode(' AND ', $conditions) : '';

        $sortable = ['created_at', 'unit_price', 'name', 'cupping_score', 'stock_quantity'];
        $sort = $q['sort'] ?? 'created_at';
        $sortCol = in_array($sort, $sortable, true) ? $sort : 'created_at';
        $sortDir = (($q['order'] ?? 'desc') === 'asc') ? 'ASC' : 'DESC';

        $countRow = Database::one("SELECT COUNT(*) AS total FROM products p $where", $params);
        $total = (int) $countRow['total'];

        $rows = Database::query(
            "SELECT p.*, c.name AS category_name, ws.name AS washing_station_name,
                    CAST(COALESCE(AVG(r.rating), 0) AS DECIMAL(3,2)) AS avg_rating,
                    COUNT(r.id) AS review_count
             FROM products p
             LEFT JOIN categories c ON c.id = p.category_id
             LEFT JOIN washing_stations ws ON ws.id = p.washing_station_id
             LEFT JOIN reviews r ON r.product_id = p.id
             $where
             GROUP BY p.id, c.name, ws.name
             ORDER BY p.$sortCol $sortDir
             LIMIT $limit OFFSET $offset",
            $params
        );

        Response::json([
            'data' => $rows,
            'pagination' => ['page' => $page, 'limit' => $limit, 'total' => $total, 'pages' => (int) ceil($total / $limit)],
        ]);
    }

    public static function getProduct(Request $req): void
    {
        $row = Database::one(
            'SELECT p.*, c.name AS category_name, ws.name AS washing_station_name, ws.district AS station_district,
                    b.batch_code, b.process_type AS batch_process, b.cupping_score AS batch_cupping,
                    CAST(COALESCE(AVG(r.rating), 0) AS DECIMAL(3,2)) AS avg_rating, COUNT(r.id) AS review_count
             FROM products p
             LEFT JOIN categories c ON c.id = p.category_id
             LEFT JOIN washing_stations ws ON ws.id = p.washing_station_id
             LEFT JOIN coffee_batches b ON b.id = p.batch_id
             LEFT JOIN reviews r ON r.product_id = p.id
             WHERE p.id = ?
             GROUP BY p.id, c.name, ws.name, ws.district, b.batch_code, b.process_type, b.cupping_score',
            [$req->params['id']]
        );
        if (!$row) {
            throw ApiError::notFound('Product not found');
        }
        Response::json(['data' => $row]);
    }

    public static function createProduct(Request $req): void
    {
        $b = $req->body;
        $stock = $b['stock_quantity'] ?? 0;

        Database::begin();
        try {
            $id = Database::insert(
                'INSERT INTO products
                  (name, coffee_type, category_id, origin_district, washing_station_id, batch_id,
                   process_type, roast_level, grade, description, weight_grams, unit_price,
                   stock_quantity, image_url, is_available, certification, cupping_score)
                 VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
                [
                    $b['name'], $b['coffee_type'] ?? null, $b['category_id'] ?? null, $b['origin_district'] ?? null,
                    $b['washing_station_id'] ?? null, $b['batch_id'] ?? null, $b['process_type'] ?? null,
                    $b['roast_level'] ?? null, $b['grade'] ?? null, $b['description'] ?? null, $b['weight_grams'] ?? null,
                    $b['unit_price'], $stock, $b['image_url'] ?? null, $b['is_available'] ?? true,
                    $b['certification'] ?? null, $b['cupping_score'] ?? null,
                ]
            );
            Database::execute(
                'INSERT INTO inventory (product_id, quantity_on_hand) VALUES (?, ?)
                 ON DUPLICATE KEY UPDATE quantity_on_hand = VALUES(quantity_on_hand)',
                [$id, $stock]
            );
            Database::commit();
        } catch (Throwable $e) {
            Database::rollback();
            throw $e;
        }

        $product = Database::one('SELECT * FROM products WHERE id = ?', [$id]);
        logAudit(['userId' => $req->user['id'], 'action' => 'create_product', 'entity' => 'product', 'entityId' => $id, 'ip' => $req->ip]);
        Response::json(['data' => $product], 201);
    }

    public static function updateProduct(Request $req): void
    {
        $fields = $req->body;
        $sets = [];
        $params = [];
        foreach (self::COLUMNS as $key) {
            if (array_key_exists($key, $fields)) {
                $sets[] = "$key = ?";
                $params[] = $fields[$key];
            }
        }
        if (!$sets) {
            throw ApiError::badRequest('No fields to update');
        }
        $params[] = $req->params['id'];
        Database::execute(
            'UPDATE products SET ' . implode(', ', $sets) . ', updated_at = NOW() WHERE id = ?',
            $params
        );
        $row = Database::one('SELECT * FROM products WHERE id = ?', [$req->params['id']]);
        if (!$row) {
            throw ApiError::notFound('Product not found');
        }
        if (array_key_exists('stock_quantity', $fields)) {
            Database::execute(
                'UPDATE inventory SET quantity_on_hand = ?, updated_at = NOW() WHERE product_id = ?',
                [$fields['stock_quantity'], $req->params['id']]
            );
        }
        logAudit(['userId' => $req->user['id'], 'action' => 'update_product', 'entity' => 'product', 'entityId' => $req->params['id'], 'ip' => $req->ip]);
        Response::json(['data' => $row]);
    }

    public static function deleteProduct(Request $req): void
    {
        $count = Database::execute('DELETE FROM products WHERE id = ?', [$req->params['id']]);
        if (!$count) {
            throw ApiError::notFound('Product not found');
        }
        logAudit(['userId' => $req->user['id'], 'action' => 'delete_product', 'entity' => 'product', 'entityId' => $req->params['id'], 'ip' => $req->ip]);
        Response::json(['message' => 'Product deleted']);
    }
}
