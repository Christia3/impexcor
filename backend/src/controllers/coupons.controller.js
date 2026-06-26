import { z } from 'zod';
import { query } from '../config/db.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiError } from '../utils/ApiError.js';

export const couponSchema = z.object({
  code: z.string().min(3),
  discount_type: z.enum(['percent', 'fixed']),
  discount_value: z.number().positive(),
  min_order_total: z.number().nonnegative().optional(),
  expires_at: z.string().datetime().optional(),
  usage_limit: z.number().int().positive().optional(),
  is_active: z.boolean().optional(),
});

export const listCoupons = asyncHandler(async (_req, res) => {
  const { rows } = await query('SELECT * FROM coupons ORDER BY created_at DESC');
  res.json({ data: rows });
});

export const createCoupon = asyncHandler(async (req, res) => {
  const b = req.body;
  const { rows } = await query(
    `INSERT INTO coupons (code, discount_type, discount_value, min_order_total, expires_at, usage_limit, is_active)
     VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
    [b.code.toUpperCase(), b.discount_type, b.discount_value, b.min_order_total ?? 0,
      b.expires_at ?? null, b.usage_limit ?? null, b.is_active ?? true],
  );
  res.status(201).json({ data: rows[0] });
});

export const deleteCoupon = asyncHandler(async (req, res) => {
  const { rowCount } = await query('DELETE FROM coupons WHERE id = $1', [req.params.id]);
  if (!rowCount) throw ApiError.notFound('Coupon not found');
  res.json({ message: 'Coupon deleted' });
});

// Public validation used by the cart.
export const validateCoupon = asyncHandler(async (req, res) => {
  const { rows } = await query(
    `SELECT code, discount_type, discount_value, min_order_total FROM coupons
     WHERE code = $1 AND is_active = TRUE AND (expires_at IS NULL OR expires_at > now())
     AND (usage_limit IS NULL OR used_count < usage_limit)`,
    [req.params.code.toUpperCase()],
  );
  if (!rows[0]) throw ApiError.notFound('Invalid or expired coupon');
  res.json({ data: rows[0] });
});
