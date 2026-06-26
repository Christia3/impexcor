import { z } from 'zod';
import { query } from '../config/db.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiError } from '../utils/ApiError.js';

export const reviewSchema = z.object({
  rating: z.number().int().min(1).max(5),
  comment: z.string().optional(),
});

export const listProductReviews = asyncHandler(async (req, res) => {
  const { rows } = await query(
    `SELECT r.*, c.full_name AS customer_name FROM reviews r
     LEFT JOIN customers c ON c.id = r.customer_id
     WHERE r.product_id = $1 ORDER BY r.created_at DESC`,
    [req.params.productId],
  );
  res.json({ data: rows });
});

export const createReview = asyncHandler(async (req, res) => {
  const { rows: cust } = await query('SELECT id FROM customers WHERE user_id = $1', [req.user.id]);
  if (!cust[0]) throw ApiError.badRequest('Only customers can review products');
  const { rating, comment } = req.body;
  const { rows } = await query(
    `INSERT INTO reviews (product_id, customer_id, rating, comment) VALUES ($1,$2,$3,$4) RETURNING *`,
    [req.params.productId, cust[0].id, rating, comment || null],
  );
  res.status(201).json({ data: rows[0] });
});

export const deleteReview = asyncHandler(async (req, res) => {
  const { rowCount } = await query('DELETE FROM reviews WHERE id = $1', [req.params.id]);
  if (!rowCount) throw ApiError.notFound('Review not found');
  res.json({ message: 'Review deleted' });
});

// Wishlist
export const listWishlist = asyncHandler(async (req, res) => {
  const { rows: cust } = await query('SELECT id FROM customers WHERE user_id = $1', [req.user.id]);
  if (!cust[0]) return res.json({ data: [] });
  const { rows } = await query(
    `SELECT w.id, w.product_id, p.name, p.unit_price, p.image_url
     FROM wishlist w JOIN products p ON p.id = w.product_id
     WHERE w.customer_id = $1 ORDER BY w.created_at DESC`,
    [cust[0].id],
  );
  res.json({ data: rows });
});

export const addWishlist = asyncHandler(async (req, res) => {
  const { rows: cust } = await query('SELECT id FROM customers WHERE user_id = $1', [req.user.id]);
  if (!cust[0]) throw ApiError.badRequest('Only customers have a wishlist');
  await query(
    `INSERT INTO wishlist (customer_id, product_id) VALUES ($1,$2)
     ON CONFLICT (customer_id, product_id) DO NOTHING`,
    [cust[0].id, req.params.productId],
  );
  res.status(201).json({ message: 'Added to wishlist' });
});

export const removeWishlist = asyncHandler(async (req, res) => {
  const { rows: cust } = await query('SELECT id FROM customers WHERE user_id = $1', [req.user.id]);
  if (!cust[0]) throw ApiError.badRequest('Only customers have a wishlist');
  await query('DELETE FROM wishlist WHERE customer_id = $1 AND product_id = $2', [cust[0].id, req.params.productId]);
  res.json({ message: 'Removed from wishlist' });
});
