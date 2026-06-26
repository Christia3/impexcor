import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { query } from '../config/db.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiError } from '../utils/ApiError.js';
import { logAudit } from '../utils/audit.js';

const ROLE_NAMES = ['admin', 'sales_manager', 'warehouse_manager', 'customer'];

export const createUserSchema = z.object({
  full_name: z.string().min(2),
  email: z.string().email(),
  password: z.string().min(6),
  phone: z.string().optional(),
  role: z.enum(ROLE_NAMES),
});

export const updateUserSchema = z.object({
  full_name: z.string().min(2).optional(),
  phone: z.string().optional(),
  role: z.enum(ROLE_NAMES).optional(),
  is_active: z.boolean().optional(),
});

export const listUsers = asyncHandler(async (req, res) => {
  const { role, search } = req.query;
  const conditions = [];
  const params = [];
  if (role) { params.push(role); conditions.push(`r.name = $${params.length}`); }
  if (search) { params.push(`%${search}%`); conditions.push(`(u.full_name ILIKE $${params.length} OR u.email ILIKE $${params.length})`); }
  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const { rows } = await query(
    `SELECT u.id, u.full_name, u.email, u.phone, u.is_active, u.email_verified,
            r.name AS role, u.created_at
     FROM users u JOIN roles r ON r.id = u.role_id ${where}
     ORDER BY u.created_at DESC`,
    params,
  );
  res.json({ data: rows });
});

export const getUser = asyncHandler(async (req, res) => {
  const { rows } = await query(
    `SELECT u.id, u.full_name, u.email, u.phone, u.is_active, r.name AS role, u.created_at
     FROM users u JOIN roles r ON r.id = u.role_id WHERE u.id = $1`,
    [req.params.id],
  );
  if (!rows[0]) throw ApiError.notFound('User not found');
  res.json({ data: rows[0] });
});

export const createUser = asyncHandler(async (req, res) => {
  const { full_name, email, password, phone, role } = req.body;
  const { rows: roleRows } = await query('SELECT id FROM roles WHERE name = $1', [role]);
  if (!roleRows[0]) throw ApiError.badRequest('Invalid role');
  const password_hash = await bcrypt.hash(password, 10);
  const { rows } = await query(
    `INSERT INTO users (role_id, full_name, email, password_hash, phone, email_verified)
     VALUES ($1, $2, $3, $4, $5, TRUE)
     RETURNING id, full_name, email, phone, is_active`,
    [roleRows[0].id, full_name, email, password_hash, phone || null],
  );
  if (role === 'customer') {
    await query(
      'INSERT INTO customers (user_id, full_name, email, phone) VALUES ($1, $2, $3, $4)',
      [rows[0].id, full_name, email, phone || null],
    );
  }
  await logAudit({ userId: req.user.id, action: 'create_user', entity: 'user', entityId: rows[0].id, ip: req.ip });
  res.status(201).json({ data: { ...rows[0], role } });
});

export const updateUser = asyncHandler(async (req, res) => {
  const { full_name, phone, role, is_active } = req.body;
  let roleId = null;
  if (role) {
    const { rows: roleRows } = await query('SELECT id FROM roles WHERE name = $1', [role]);
    if (!roleRows[0]) throw ApiError.badRequest('Invalid role');
    roleId = roleRows[0].id;
  }
  const { rows } = await query(
    `UPDATE users SET
       full_name = COALESCE($1, full_name),
       phone = COALESCE($2, phone),
       role_id = COALESCE($3, role_id),
       is_active = COALESCE($4, is_active),
       updated_at = now()
     WHERE id = $5
     RETURNING id, full_name, email, phone, is_active`,
    [full_name ?? null, phone ?? null, roleId, is_active ?? null, req.params.id],
  );
  if (!rows[0]) throw ApiError.notFound('User not found');
  await logAudit({ userId: req.user.id, action: 'update_user', entity: 'user', entityId: req.params.id, ip: req.ip });
  res.json({ data: rows[0] });
});

export const deleteUser = asyncHandler(async (req, res) => {
  if (Number(req.params.id) === req.user.id) throw ApiError.badRequest('You cannot delete your own account');
  const { rowCount } = await query('DELETE FROM users WHERE id = $1', [req.params.id]);
  if (!rowCount) throw ApiError.notFound('User not found');
  await logAudit({ userId: req.user.id, action: 'delete_user', entity: 'user', entityId: req.params.id, ip: req.ip });
  res.json({ message: 'User deleted' });
});

export const updateProfileSchema = z.object({
  full_name: z.string().min(2).optional(),
  phone: z.string().optional(),
  address: z.string().optional(),
  city: z.string().optional(),
  country: z.string().optional(),
});

export const updateProfile = asyncHandler(async (req, res) => {
  const { full_name, phone, address, city, country } = req.body;
  await query(
    `UPDATE users SET full_name = COALESCE($1, full_name), phone = COALESCE($2, phone), updated_at = now()
     WHERE id = $3`,
    [full_name ?? null, phone ?? null, req.user.id],
  );
  await query(
    `UPDATE customers SET
       full_name = COALESCE($1, full_name), phone = COALESCE($2, phone),
       address = COALESCE($3, address), city = COALESCE($4, city), country = COALESCE($5, country)
     WHERE user_id = $6`,
    [full_name ?? null, phone ?? null, address ?? null, city ?? null, country ?? null, req.user.id],
  );
  res.json({ message: 'Profile updated' });
});
