<?php

class CustomersController
{
    public static function listCustomers(Request $req): void
    {
        $params = [];
        $where = '';
        if (!empty($req->query['search'])) {
            $params[] = '%' . $req->query['search'] . '%';
            $params[] = '%' . $req->query['search'] . '%';
            $where = 'WHERE c.full_name LIKE ? OR c.email LIKE ?';
        }
        $rows = Database::query(
            "SELECT c.*, COUNT(o.id) AS order_count,
                    CAST(COALESCE(SUM(o.total), 0) AS DECIMAL(12,2)) AS total_spent
             FROM customers c LEFT JOIN orders o ON o.customer_id = c.id
             $where
             GROUP BY c.id ORDER BY c.created_at DESC",
            $params
        );
        Response::json(['data' => $rows]);
    }

    public static function getCustomer(Request $req): void
    {
        $customer = Database::one('SELECT * FROM customers WHERE id = ?', [$req->params['id']]);
        if (!$customer) {
            throw ApiError::notFound('Customer not found');
        }
        $orders = Database::query(
            'SELECT id, order_number, total, order_status, created_at FROM orders WHERE customer_id = ? ORDER BY created_at DESC',
            [$req->params['id']]
        );
        Response::json(['data' => array_merge($customer, ['orders' => $orders])]);
    }
}
