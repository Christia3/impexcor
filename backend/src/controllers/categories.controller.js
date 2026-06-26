import { z } from 'zod';
import { query } from '../config/db.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiError } from '../utils/ApiError.js';

const slugify = (s) => s.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export const categorySchema = z.object({
  name: z.string().min(2),
  description: z.string().optional(),
});

export const listCategories = asyncHandler(async (_req, res) => {
  const { rows } = await query(
    `SELECT c.*, COUNT(p.id)::int AS product_count
     FROM categories c LEFT JOIN products p ON p.category_id = c.id
     GROUP BY c.id ORDER BY c.name`,
  );
  res.json({ data: rows });
});

export const createCategory = asyncHandler(async (req, res) => {
  const { name, description } = req.body;
  const { rows } = await query(
    'INSERT INTO categories (name, slug, description) VALUES ($1, $2, $3) RETURNING *',
    [name, slugify(name), description || null],
  );
  res.status(201).json({ data: rows[0] });
});

export const updateCategory = asyncHandler(async (req, res) => {
  const { name, description } = req.body;
  const { rows } = await query(
    `UPDATE categories SET name = COALESCE($1, name), slug = COALESCE($2, slug),
       description = COALESCE($3, description) WHERE id = $4 RETURNING *`,
    [name ?? null, name ? slugify(name) : null, description ?? null, req.params.id],
  );
  if (!rows[0]) throw ApiError.notFound('Category not found');
  res.json({ data: rows[0] });
});

export const deleteCategory = asyncHandler(async (req, res) => {
  const { rowCount } = await query('DELETE FROM categories WHERE id = $1', [req.params.id]);
  if (!rowCount) throw ApiError.notFound('Category not found');
  res.json({ message: 'Category deleted' });
});
