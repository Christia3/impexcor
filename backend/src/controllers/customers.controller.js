import { query } from '../config/db.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiError } from '../utils/ApiError.js';

export const listCustomers = asyncHandler(async (req, res) => {
  const { search } = req.query;
  const params = [];
  let where = '';
  if (search) { params.push(`%${search}%`); where = `WHERE c.full_name ILIKE $1 OR c.email ILIKE $1`; }
  const { rows } = await query(
    `SELECT c.*, COUNT(o.id)::int AS order_count,
            COALESCE(SUM(o.total), 0)::numeric(12,2) AS total_spent
     FROM customers c LEFT JOIN orders o ON o.customer_id = c.id
     ${where}
     GROUP BY c.id ORDER BY c.created_at DESC`,
    params,
  );
  res.json({ data: rows });
});

export const getCustomer = asyncHandler(async (req, res) => {
  const { rows } = await query('SELECT * FROM customers WHERE id = $1', [req.params.id]);
  if (!rows[0]) throw ApiError.notFound('Customer not found');
  const orders = await query(
    'SELECT id, order_number, total, order_status, created_at FROM orders WHERE customer_id = $1 ORDER BY created_at DESC',
    [req.params.id]);
  res.json({ data: { ...rows[0], orders: orders.rows } });
});
