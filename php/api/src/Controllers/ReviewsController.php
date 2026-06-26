<?php

class ReviewsController
{
    public static array $reviewSchema = [
        'rating'  => ['type' => 'int', 'min' => 1, 'max' => 5],
        'comment' => ['type' => 'string', 'optional' => true],
    ];

    public static function listProductReviews(Request $req): void
    {
        $rows = Database::query(
            'SELECT r.*, c.full_name AS customer_name FROM reviews r
             LEFT JOIN customers c ON c.id = r.customer_id
             WHERE r.product_id = ? ORDER BY r.created_at DESC',
            [$req->params['productId']]
        );
        Response::json(['data' => $rows]);
    }

    public static function createReview(Request $req): void
    {
        $cust = Database::one('SELECT id FROM customers WHERE user_id = ?', [$req->user['id']]);
        if (!$cust) {
            throw ApiError::badRequest('Only customers can review products');
        }
        $b = $req->body;
        $id = Database::insert(
            'INSERT INTO reviews (product_id, customer_id, rating, comment) VALUES (?,?,?,?)',
            [$req->params['productId'], $cust['id'], $b['rating'], $b['comment'] ?? null]
        );
        $row = Database::one('SELECT * FROM reviews WHERE id = ?', [$id]);
        Response::json(['data' => $row], 201);
    }

    public static function deleteReview(Request $req): void
    {
        $count = Database::execute('DELETE FROM reviews WHERE id = ?', [$req->params['id']]);
        if (!$count) {
            throw ApiError::notFound('Review not found');
        }
        Response::json(['message' => 'Review deleted']);
    }

    public static function listWishlist(Request $req): void
    {
        $cust = Database::one('SELECT id FROM customers WHERE user_id = ?', [$req->user['id']]);
        if (!$cust) {
            Response::json(['data' => []]);
            return;
        }
        $rows = Database::query(
            'SELECT w.id, w.product_id, p.name, p.unit_price, p.image_url
             FROM wishlist w JOIN products p ON p.id = w.product_id
             WHERE w.customer_id = ? ORDER BY w.created_at DESC',
            [$cust['id']]
        );
        Response::json(['data' => $rows]);
    }

    public static function addWishlist(Request $req): void
    {
        $cust = Database::one('SELECT id FROM customers WHERE user_id = ?', [$req->user['id']]);
        if (!$cust) {
            throw ApiError::badRequest('Only customers have a wishlist');
        }
        Database::execute(
            'INSERT INTO wishlist (customer_id, product_id) VALUES (?, ?)
             ON DUPLICATE KEY UPDATE customer_id = customer_id',
            [$cust['id'], $req->params['productId']]
        );
        Response::json(['message' => 'Added to wishlist'], 201);
    }

    public static function removeWishlist(Request $req): void
    {
        $cust = Database::one('SELECT id FROM customers WHERE user_id = ?', [$req->user['id']]);
        if (!$cust) {
            throw ApiError::badRequest('Only customers have a wishlist');
        }
        Database::execute('DELETE FROM wishlist WHERE customer_id = ? AND product_id = ?', [$cust['id'], $req->params['productId']]);
        Response::json(['message' => 'Removed from wishlist']);
    }
}
