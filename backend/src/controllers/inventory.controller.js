import { z } from 'zod';
import { query, withTransaction } from '../config/db.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiError } from '../utils/ApiError.js';
import { logAudit } from '../utils/audit.js';
import { notifyRoles } from '../utils/notify.js';

export const listInventory = asyncHandler(async (req, res) => {
  const lowOnly = req.query.low === 'true';
  const having = lowOnly ? 'WHERE i.quantity_on_hand <= i.minimum_stock' : '';
  const { rows } = await query(
    `SELECT i.*, p.name AS product_name, p.unit_price, p.image_url,
            (i.quantity_on_hand <= i.minimum_stock) AS is_low
     FROM inventory i JOIN products p ON p.id = i.product_id
     ${having}
     ORDER BY is_low DESC, p.name`,
  );
  res.json({ data: rows });
});

export const getLowStock = asyncHandler(async (_req, res) => {
  const { rows } = await query(
    `SELECT i.*, p.name AS product_name FROM inventory i JOIN products p ON p.id = i.product_id
     WHERE i.quantity_on_hand <= i.minimum_stock ORDER BY i.quantity_on_hand ASC`,
  );
  res.json({ data: rows });
});

export const updateInventorySchema = z.object({
  minimum_stock: z.number().int().nonnegative().optional(),
  reorder_level: z.number().int().nonnegative().optional(),
  warehouse_location: z.string().optional(),
});

export const updateInventory = asyncHandler(async (req, res) => {
  const { minimum_stock, reorder_level, warehouse_location } = req.body;
  const { rows } = await query(
    `UPDATE inventory SET
       minimum_stock = COALESCE($1, minimum_stock),
       reorder_level = COALESCE($2, reorder_level),
       warehouse_location = COALESCE($3, warehouse_location),
       updated_at = now()
     WHERE product_id = $4 RETURNING *`,
    [minimum_stock ?? null, reorder_level ?? null, warehouse_location ?? null, req.params.productId],
  );
  if (!rows[0]) throw ApiError.notFound('Inventory record not found');
  res.json({ data: rows[0] });
});

export const stockMovementSchema = z.object({
  movement_type: z.enum(['incoming', 'outgoing', 'adjustment']),
  quantity: z.number().int().positive(),
  reference: z.string().optional(),
  note: z.string().optional(),
});

// Records a stock movement and adjusts product + inventory quantities atomically.
export const recordMovement = asyncHandler(async (req, res) => {
  const productId = Number(req.params.productId);
  const { movement_type, quantity, reference, note } = req.body;

  const result = await withTransaction(async (client) => {
    const { rows: prodRows } = await client.query('SELECT * FROM products WHERE id = $1 FOR UPDATE', [productId]);
    const product = prodRows[0];
    if (!product) throw ApiError.notFound('Product not found');

    const delta = movement_type === 'outgoing' ? -quantity : quantity;
    if (product.stock_quantity + delta < 0) throw ApiError.badRequest('Insufficient stock for this movement');

    await client.query('UPDATE products SET stock_quantity = stock_quantity + $1, updated_at = now() WHERE id = $2', [delta, productId]);
    const { rows: invRows } = await client.query(
      `UPDATE inventory SET quantity_on_hand = quantity_on_hand + $1, updated_at = now()
       WHERE product_id = $2 RETURNING *`, [delta, productId]);
    await client.query(
      `INSERT INTO stock_movements (product_id, movement_type, quantity, reference, note, created_by)
       VALUES ($1,$2,$3,$4,$5,$6)`,
      [productId, movement_type, quantity, reference || null, note || null, req.user.id]);
    return invRows[0];
  });

  if (result.quantity_on_hand <= result.minimum_stock) {
    await notifyRoles(['admin', 'warehouse_manager'], {
      type: 'low_inventory',
      title: 'Low stock alert',
      message: `Product #${productId} is at or below minimum stock (${result.quantity_on_hand}).`,
    });
  }
  await logAudit({ userId: req.user.id, action: `stock_${movement_type}`, entity: 'product', entityId: productId, metadata: { quantity }, ip: req.ip });
  res.status(201).json({ data: result });
});

export const listMovements = asyncHandler(async (req, res) => {
  const { product_id } = req.query;
  const params = [];
  let where = '';
  if (product_id) { params.push(product_id); where = 'WHERE sm.product_id = $1'; }
  const { rows } = await query(
    `SELECT sm.*, p.name AS product_name, u.full_name AS created_by_name
     FROM stock_movements sm
     JOIN products p ON p.id = sm.product_id
     LEFT JOIN users u ON u.id = sm.created_by
     ${where} ORDER BY sm.created_at DESC LIMIT 200`,
    params,
  );
  res.json({ data: rows });
});
