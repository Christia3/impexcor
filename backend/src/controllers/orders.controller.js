import { z } from 'zod';
import { query, withTransaction } from '../config/db.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiError } from '../utils/ApiError.js';
import { logAudit } from '../utils/audit.js';
import { notify, notifyRoles } from '../utils/notify.js';

const ORDER_STATUSES = ['pending', 'approved', 'processing', 'packed', 'shipped', 'delivered', 'cancelled'];
const PAYMENT_METHODS = ['credit_card', 'visa', 'mastercard', 'mobile_money', 'bank_transfer', 'paypal'];

export const checkoutSchema = z.object({
  items: z.array(z.object({
    product_id: z.number().int(),
    quantity: z.number().int().positive(),
  })).min(1),
  shipping_address: z.string().min(3),
  payment_method: z.enum(PAYMENT_METHODS),
  coupon_code: z.string().optional(),
  notes: z.string().optional(),
});

function genOrderNumber() {
  const d = new Date();
  const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `IMPX-${stamp}-${rand}`;
}

async function getCustomerId(userId) {
  const { rows } = await query('SELECT id FROM customers WHERE user_id = $1', [userId]);
  return rows[0]?.id || null;
}

// Customer checkout: validates stock, applies coupon, decrements inventory.
export const checkout = asyncHandler(async (req, res) => {
  const { items, shipping_address, payment_method, coupon_code, notes } = req.body;
  const customerId = await getCustomerId(req.user.id);
  if (!customerId) throw ApiError.badRequest('Only customers can place orders');

  const order = await withTransaction(async (client) => {
    let subtotal = 0;
    const lineItems = [];
    for (const item of items) {
      const { rows } = await client.query('SELECT * FROM products WHERE id = $1 FOR UPDATE', [item.product_id]);
      const product = rows[0];
      if (!product) throw ApiError.badRequest(`Product ${item.product_id} not found`);
      if (!product.is_available) throw ApiError.badRequest(`${product.name} is not available`);
      if (product.stock_quantity < item.quantity) {
        throw ApiError.badRequest(`Insufficient stock for ${product.name} (available: ${product.stock_quantity})`);
      }
      const lineTotal = Number(product.unit_price) * item.quantity;
      subtotal += lineTotal;
      lineItems.push({ product, quantity: item.quantity, unit_price: Number(product.unit_price), line_total: lineTotal });
    }

    let discount = 0;
    let couponId = null;
    if (coupon_code) {
      const { rows } = await client.query(
        `SELECT * FROM coupons WHERE code = $1 AND is_active = TRUE
         AND (expires_at IS NULL OR expires_at > now())`, [coupon_code]);
      const coupon = rows[0];
      if (!coupon) throw ApiError.badRequest('Invalid or expired coupon');
      if (coupon.usage_limit && coupon.used_count >= coupon.usage_limit) throw ApiError.badRequest('Coupon usage limit reached');
      if (Number(coupon.min_order_total) > subtotal) throw ApiError.badRequest('Order total does not meet coupon minimum');
      discount = coupon.discount_type === 'percent'
        ? (subtotal * Number(coupon.discount_value)) / 100
        : Number(coupon.discount_value);
      discount = Math.min(discount, subtotal);
      couponId = coupon.id;
      await client.query('UPDATE coupons SET used_count = used_count + 1 WHERE id = $1', [coupon.id]);
    }

    const total = subtotal - discount;
    const orderNumber = genOrderNumber();
    const { rows: orderRows } = await client.query(
      `INSERT INTO orders (order_number, customer_id, coupon_id, subtotal, discount, total,
        shipping_address, payment_method, notes)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
      [orderNumber, customerId, couponId, subtotal, discount, total, shipping_address, payment_method, notes || null],
    );
    const createdOrder = orderRows[0];

    for (const li of lineItems) {
      await client.query(
        `INSERT INTO order_items (order_id, product_id, product_name, quantity, unit_price, line_total)
         VALUES ($1,$2,$3,$4,$5,$6)`,
        [createdOrder.id, li.product.id, li.product.name, li.quantity, li.unit_price, li.line_total],
      );
      await client.query('UPDATE products SET stock_quantity = stock_quantity - $1 WHERE id = $2',
        [li.quantity, li.product.id]);
      await client.query(
        `UPDATE inventory SET quantity_on_hand = quantity_on_hand - $1, updated_at = now() WHERE product_id = $2`,
        [li.quantity, li.product.id]);
      await client.query(
        `INSERT INTO stock_movements (product_id, movement_type, quantity, reference, created_by)
         VALUES ($1, 'outgoing', $2, $3, $4)`,
        [li.product.id, li.quantity, orderNumber, req.user.id]);
    }

    await client.query(
      `INSERT INTO payments (order_id, amount, method, status) VALUES ($1, $2, $3, 'pending')`,
      [createdOrder.id, total, payment_method]);

    // Loyalty: 1 point per 1000 RWF spent.
    await client.query('UPDATE customers SET loyalty_points = loyalty_points + $1 WHERE id = $2',
      [Math.floor(total / 1000), customerId]);

    return createdOrder;
  });

  await notifyRoles(['admin', 'sales_manager'], {
    type: 'new_order',
    title: 'New order received',
    message: `Order ${order.order_number} placed (${order.total} RWF).`,
  });
  await notify({ userId: req.user.id, type: 'new_order', title: 'Order placed',
    message: `Your order ${order.order_number} has been received.` });
  await logAudit({ userId: req.user.id, action: 'checkout', entity: 'order', entityId: order.id, ip: req.ip });

  res.status(201).json({ data: order });
});

// Admin/sales list all orders; customers see only their own.
export const listOrders = asyncHandler(async (req, res) => {
  const { status, search } = req.query;
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(100, Number(req.query.limit) || 20);
  const offset = (page - 1) * limit;

  const conditions = [];
  const params = [];
  if (req.user.role === 'customer') {
    const customerId = await getCustomerId(req.user.id);
    params.push(customerId);
    conditions.push(`o.customer_id = $${params.length}`);
  }
  if (status) { params.push(status); conditions.push(`o.order_status = $${params.length}`); }
  if (search) { params.push(`%${search}%`); conditions.push(`(o.order_number ILIKE $${params.length} OR c.full_name ILIKE $${params.length})`); }
  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  const countRes = await query(`SELECT COUNT(*)::int AS total FROM orders o LEFT JOIN customers c ON c.id = o.customer_id ${where}`, params);
  params.push(limit); params.push(offset);
  const { rows } = await query(
    `SELECT o.*, c.full_name AS customer_name, c.email AS customer_email,
            (SELECT COUNT(*)::int FROM order_items oi WHERE oi.order_id = o.id) AS item_count
     FROM orders o LEFT JOIN customers c ON c.id = o.customer_id
     ${where} ORDER BY o.created_at DESC LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params,
  );
  res.json({ data: rows, pagination: { page, limit, total: countRes.rows[0].total, pages: Math.ceil(countRes.rows[0].total / limit) } });
});

export const getOrder = asyncHandler(async (req, res) => {
  const { rows } = await query(
    `SELECT o.*, c.full_name AS customer_name, c.email AS customer_email, c.phone AS customer_phone, c.user_id
     FROM orders o LEFT JOIN customers c ON c.id = o.customer_id WHERE o.id = $1`,
    [req.params.id],
  );
  const order = rows[0];
  if (!order) throw ApiError.notFound('Order not found');
  if (req.user.role === 'customer' && order.user_id !== req.user.id) throw ApiError.forbidden();

  const items = await query('SELECT * FROM order_items WHERE order_id = $1', [order.id]);
  const payments = await query('SELECT * FROM payments WHERE order_id = $1 ORDER BY created_at', [order.id]);
  const shipments = await query('SELECT * FROM shipments WHERE order_id = $1 ORDER BY created_at', [order.id]);
  res.json({ data: { ...order, items: items.rows, payments: payments.rows, shipments: shipments.rows } });
});

export const updateStatusSchema = z.object({
  order_status: z.enum(ORDER_STATUSES).optional(),
  payment_status: z.enum(['unpaid', 'paid', 'refunded']).optional(),
  tracking_number: z.string().optional(),
});

export const updateOrderStatus = asyncHandler(async (req, res) => {
  const { order_status, payment_status, tracking_number } = req.body;
  const { rows } = await query(
    `UPDATE orders SET
       order_status = COALESCE($1, order_status),
       payment_status = COALESCE($2, payment_status),
       tracking_number = COALESCE($3, tracking_number),
       updated_at = now()
     WHERE id = $4 RETURNING *`,
    [order_status ?? null, payment_status ?? null, tracking_number ?? null, req.params.id],
  );
  const order = rows[0];
  if (!order) throw ApiError.notFound('Order not found');

  if (payment_status === 'paid') {
    await query(`UPDATE payments SET status = 'completed', paid_at = now() WHERE order_id = $1`, [order.id]);
  }
  const { rows: cust } = await query('SELECT user_id FROM customers WHERE id = $1', [order.customer_id]);
  if (cust[0]?.user_id) {
    await notify({ userId: cust[0].user_id, type: 'shipment', title: 'Order update',
      message: `Order ${order.order_number} is now ${order.order_status} (payment: ${order.payment_status}).` });
  }
  await logAudit({ userId: req.user.id, action: 'update_order', entity: 'order', entityId: order.id,
    metadata: { order_status, payment_status }, ip: req.ip });
  res.json({ data: order });
});

// Approve / reject helpers.
export const approveOrder = asyncHandler(async (req, res) => {
  const { rows } = await query(
    `UPDATE orders SET order_status = 'approved', updated_at = now() WHERE id = $1 RETURNING *`, [req.params.id]);
  if (!rows[0]) throw ApiError.notFound('Order not found');
  await logAudit({ userId: req.user.id, action: 'approve_order', entity: 'order', entityId: req.params.id, ip: req.ip });
  res.json({ data: rows[0] });
});

export const rejectOrder = asyncHandler(async (req, res) => {
  const order = await withTransaction(async (client) => {
    const { rows } = await client.query(
      `UPDATE orders SET order_status = 'cancelled', updated_at = now() WHERE id = $1 RETURNING *`, [req.params.id]);
    if (!rows[0]) throw ApiError.notFound('Order not found');
    // Restock items.
    const { rows: items } = await client.query('SELECT * FROM order_items WHERE order_id = $1', [req.params.id]);
    for (const it of items) {
      if (it.product_id) {
        await client.query('UPDATE products SET stock_quantity = stock_quantity + $1 WHERE id = $2', [it.quantity, it.product_id]);
        await client.query('UPDATE inventory SET quantity_on_hand = quantity_on_hand + $1 WHERE product_id = $2', [it.quantity, it.product_id]);
      }
    }
    return rows[0];
  });
  await logAudit({ userId: req.user.id, action: 'reject_order', entity: 'order', entityId: req.params.id, ip: req.ip });
  res.json({ data: order });
});
