import { z } from 'zod';
import { query, withTransaction } from '../config/db.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiError } from '../utils/ApiError.js';
import { logAudit } from '../utils/audit.js';

export const productSchema = z.object({
  name: z.string().min(2),
  coffee_type: z.string().optional(),
  category_id: z.number().int().optional().nullable(),
  origin_district: z.string().optional(),
  washing_station_id: z.number().int().optional().nullable(),
  batch_id: z.number().int().optional().nullable(),
  process_type: z.string().optional(),
  roast_level: z.string().optional(),
  grade: z.string().optional(),
  description: z.string().optional(),
  weight_grams: z.number().int().optional(),
  unit_price: z.number().nonnegative(),
  stock_quantity: z.number().int().nonnegative().default(0),
  image_url: z.string().optional(),
  is_available: z.boolean().optional(),
  certification: z.string().optional(),
  cupping_score: z.number().optional(),
});

export const updateProductSchema = productSchema.partial();

// List with search & filtering + pagination.
export const listProducts = asyncHandler(async (req, res) => {
  const {
    search, category_id, coffee_type, origin, washing_station_id,
    roast_level, min_price, max_price, available, sort = 'created_at', order = 'desc',
  } = req.query;
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(100, Number(req.query.limit) || 12);
  const offset = (page - 1) * limit;

  const conditions = [];
  const params = [];
  // Adds a single-binding condition; the $$ placeholder is replaced with the param index.
  const add = (clause, value) => { params.push(value); conditions.push(clause.replace('$$', `$${params.length}`)); };

  if (search) {
    params.push(`%${search}%`);
    const i = params.length;
    conditions.push(`(p.name ILIKE $${i} OR p.description ILIKE $${i} OR p.origin_district ILIKE $${i})`);
  }
  if (category_id) add('p.category_id = $$', Number(category_id));
  if (coffee_type) add('p.coffee_type ILIKE $$', `%${coffee_type}%`);
  if (origin) add('p.origin_district ILIKE $$', `%${origin}%`);
  if (washing_station_id) add('p.washing_station_id = $$', Number(washing_station_id));
  if (roast_level) add('p.roast_level ILIKE $$', `%${roast_level}%`);
  if (min_price) add('p.unit_price >= $$', Number(min_price));
  if (max_price) add('p.unit_price <= $$', Number(max_price));
  if (available !== undefined) add('p.is_available = $$', available === 'true' || available === true);

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const sortable = ['created_at', 'unit_price', 'name', 'cupping_score', 'stock_quantity'];
  const sortCol = sortable.includes(sort) ? sort : 'created_at';
  const sortDir = order === 'asc' ? 'ASC' : 'DESC';

  const countRes = await query(`SELECT COUNT(*)::int AS total FROM products p ${where}`, params);
  const total = countRes.rows[0].total;

  params.push(limit); params.push(offset);
  const { rows } = await query(
    `SELECT p.*, c.name AS category_name, ws.name AS washing_station_name,
            COALESCE(AVG(r.rating), 0)::numeric(3,2) AS avg_rating,
            COUNT(r.id)::int AS review_count
     FROM products p
     LEFT JOIN categories c ON c.id = p.category_id
     LEFT JOIN washing_stations ws ON ws.id = p.washing_station_id
     LEFT JOIN reviews r ON r.product_id = p.id
     ${where}
     GROUP BY p.id, c.name, ws.name
     ORDER BY p.${sortCol} ${sortDir}
     LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params,
  );
  res.json({ data: rows, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
});

export const getProduct = asyncHandler(async (req, res) => {
  const { rows } = await query(
    `SELECT p.*, c.name AS category_name, ws.name AS washing_station_name, ws.district AS station_district,
            b.batch_code, b.process_type AS batch_process, b.cupping_score AS batch_cupping,
            COALESCE(AVG(r.rating), 0)::numeric(3,2) AS avg_rating, COUNT(r.id)::int AS review_count
     FROM products p
     LEFT JOIN categories c ON c.id = p.category_id
     LEFT JOIN washing_stations ws ON ws.id = p.washing_station_id
     LEFT JOIN coffee_batches b ON b.id = p.batch_id
     LEFT JOIN reviews r ON r.product_id = p.id
     WHERE p.id = $1
     GROUP BY p.id, c.name, ws.name, ws.district, b.batch_code, b.process_type, b.cupping_score`,
    [req.params.id],
  );
  if (!rows[0]) throw ApiError.notFound('Product not found');
  res.json({ data: rows[0] });
});

export const createProduct = asyncHandler(async (req, res) => {
  const b = req.body;
  const product = await withTransaction(async (client) => {
    const { rows } = await client.query(
      `INSERT INTO products
        (name, coffee_type, category_id, origin_district, washing_station_id, batch_id,
         process_type, roast_level, grade, description, weight_grams, unit_price,
         stock_quantity, image_url, is_available, certification, cupping_score)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)
       RETURNING *`,
      [b.name, b.coffee_type, b.category_id, b.origin_district, b.washing_station_id, b.batch_id,
        b.process_type, b.roast_level, b.grade, b.description, b.weight_grams, b.unit_price,
        b.stock_quantity ?? 0, b.image_url, b.is_available ?? true, b.certification, b.cupping_score],
    );
    const created = rows[0];
    await client.query(
      `INSERT INTO inventory (product_id, quantity_on_hand) VALUES ($1, $2)
       ON CONFLICT (product_id) DO UPDATE SET quantity_on_hand = EXCLUDED.quantity_on_hand`,
      [created.id, b.stock_quantity ?? 0],
    );
    return created;
  });
  await logAudit({ userId: req.user.id, action: 'create_product', entity: 'product', entityId: product.id, ip: req.ip });
  res.status(201).json({ data: product });
});

export const updateProduct = asyncHandler(async (req, res) => {
  const fields = req.body;
  const allowed = Object.keys(productSchema.shape);
  const sets = [];
  const params = [];
  for (const key of allowed) {
    if (fields[key] !== undefined) { params.push(fields[key]); sets.push(`${key} = $${params.length}`); }
  }
  if (!sets.length) throw ApiError.badRequest('No fields to update');
  params.push(req.params.id);
  const { rows } = await query(
    `UPDATE products SET ${sets.join(', ')}, updated_at = now() WHERE id = $${params.length} RETURNING *`,
    params,
  );
  if (!rows[0]) throw ApiError.notFound('Product not found');
  if (fields.stock_quantity !== undefined) {
    await query('UPDATE inventory SET quantity_on_hand = $1, updated_at = now() WHERE product_id = $2',
      [fields.stock_quantity, req.params.id]);
  }
  await logAudit({ userId: req.user.id, action: 'update_product', entity: 'product', entityId: req.params.id, ip: req.ip });
  res.json({ data: rows[0] });
});

export const deleteProduct = asyncHandler(async (req, res) => {
  const { rowCount } = await query('DELETE FROM products WHERE id = $1', [req.params.id]);
  if (!rowCount) throw ApiError.notFound('Product not found');
  await logAudit({ userId: req.user.id, action: 'delete_product', entity: 'product', entityId: req.params.id, ip: req.ip });
  res.json({ message: 'Product deleted' });
});
