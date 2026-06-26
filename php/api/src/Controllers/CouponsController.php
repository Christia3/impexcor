<?php

class CouponsController
{
    public static array $couponSchema = [
        'code'            => ['type' => 'string', 'min' => 3],
        'discount_type'   => ['type' => 'enum', 'values' => ['percent', 'fixed']],
        'discount_value'  => ['type' => 'number', 'min' => 0],
        'min_order_total' => ['type' => 'number', 'optional' => true],
        'expires_at'      => ['type' => 'string', 'optional' => true],
        'usage_limit'     => ['type' => 'int', 'optional' => true],
        'is_active'       => ['type' => 'boolean', 'optional' => true],
    ];

    public static function listCoupons(Request $req): void
    {
        $rows = Database::query('SELECT * FROM coupons ORDER BY created_at DESC');
        Response::json(['data' => $rows]);
    }

    public static function createCoupon(Request $req): void
    {
        $b = $req->body;
        $id = Database::insert(
            'INSERT INTO coupons (code, discount_type, discount_value, min_order_total, expires_at, usage_limit, is_active)
             VALUES (?,?,?,?,?,?,?)',
            [
                strtoupper($b['code']), $b['discount_type'], $b['discount_value'], $b['min_order_total'] ?? 0,
                $b['expires_at'] ?? null, $b['usage_limit'] ?? null, $b['is_active'] ?? true,
            ]
        );
        $row = Database::one('SELECT * FROM coupons WHERE id = ?', [$id]);
        Response::json(['data' => $row], 201);
    }

    public static function deleteCoupon(Request $req): void
    {
        $count = Database::execute('DELETE FROM coupons WHERE id = ?', [$req->params['id']]);
        if (!$count) {
            throw ApiError::notFound('Coupon not found');
        }
        Response::json(['message' => 'Coupon deleted']);
    }

    public static function validateCoupon(Request $req): void
    {
        $row = Database::one(
            'SELECT code, discount_type, discount_value, min_order_total FROM coupons
             WHERE code = ? AND is_active = TRUE AND (expires_at IS NULL OR expires_at > NOW())
             AND (usage_limit IS NULL OR used_count < usage_limit)',
            [strtoupper($req->params['code'])]
        );
        if (!$row) {
            throw ApiError::notFound('Invalid or expired coupon');
        }
        Response::json(['data' => $row]);
    }
}
