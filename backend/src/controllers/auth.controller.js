import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import { z } from 'zod';
import { query, withTransaction } from '../config/db.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiError } from '../utils/ApiError.js';
import { signToken } from '../utils/jwt.js';
import { logAudit } from '../utils/audit.js';
import { notifyRoles, sendEmailStub } from '../utils/notify.js';

export const registerSchema = z.object({
  full_name: z.string().min(2),
  email: z.string().email(),
  password: z.string().min(6),
  phone: z.string().optional(),
});

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

function sanitize(user) {
  // eslint-disable-next-line no-unused-vars
  const { password_hash, verification_token, reset_token, reset_token_expires, ...rest } = user;
  return rest;
}

// Public self-registration always creates a customer account.
export const register = asyncHandler(async (req, res) => {
  const { full_name, email, password, phone } = req.body;

  const exists = await query('SELECT id FROM users WHERE email = $1', [email]);
  if (exists.rows[0]) throw ApiError.conflict('Email already registered');

  const password_hash = await bcrypt.hash(password, 10);
  const verification_token = crypto.randomBytes(24).toString('hex');

  const user = await withTransaction(async (client) => {
    const { rows: roleRows } = await client.query(
      "SELECT id FROM roles WHERE name = 'customer'",
    );
    const roleId = roleRows[0].id;
    const { rows } = await client.query(
      `INSERT INTO users (role_id, full_name, email, password_hash, phone, verification_token)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
      [roleId, full_name, email, password_hash, phone || null, verification_token],
    );
    const created = rows[0];
    await client.query(
      `INSERT INTO customers (user_id, full_name, email, phone) VALUES ($1, $2, $3, $4)`,
      [created.id, full_name, email, phone || null],
    );
    return created;
  });

  sendEmailStub(email, 'Verify your Impexcor account',
    `Welcome ${full_name}! Verify your email: ${process.env.CLIENT_URL || ''}/verify/${verification_token}`);
  await notifyRoles(['admin'], {
    type: 'registration',
    title: 'New customer registration',
    message: `${full_name} (${email}) registered.`,
  });
  await logAudit({ userId: user.id, action: 'register', entity: 'user', entityId: user.id, ip: req.ip });

  const token = signToken({ sub: user.id, role: 'customer' });
  res.status(201).json({ token, user: { ...sanitize(user), role: 'customer' } });
});

export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const { rows } = await query(
    `SELECT u.*, r.name AS role FROM users u JOIN roles r ON r.id = u.role_id WHERE email = $1`,
    [email],
  );
  const user = rows[0];
  if (!user) throw ApiError.unauthorized('Invalid credentials');
  if (!user.is_active) throw ApiError.forbidden('Account is disabled');

  const ok = await bcrypt.compare(password, user.password_hash);
  if (!ok) throw ApiError.unauthorized('Invalid credentials');

  await logAudit({ userId: user.id, action: 'login', entity: 'user', entityId: user.id, ip: req.ip });
  const token = signToken({ sub: user.id, role: user.role });
  res.json({ token, user: sanitize(user) });
});

export const me = asyncHandler(async (req, res) => {
  const { rows } = await query(
    `SELECT u.id, u.full_name, u.email, u.phone, u.email_verified, r.name AS role,
            c.id AS customer_id, c.address, c.city, c.country, c.loyalty_points
     FROM users u JOIN roles r ON r.id = u.role_id
     LEFT JOIN customers c ON c.user_id = u.id
     WHERE u.id = $1`,
    [req.user.id],
  );
  res.json({ user: rows[0] });
});

export const verifyEmailSchema = z.object({ token: z.string().min(10) });
export const verifyEmail = asyncHandler(async (req, res) => {
  const { rows } = await query(
    `UPDATE users SET email_verified = TRUE, verification_token = NULL
     WHERE verification_token = $1 RETURNING id`,
    [req.params.token],
  );
  if (!rows[0]) throw ApiError.badRequest('Invalid verification token');
  res.json({ message: 'Email verified' });
});

export const forgotSchema = z.object({ email: z.string().email() });
export const forgotPassword = asyncHandler(async (req, res) => {
  const token = crypto.randomBytes(24).toString('hex');
  const { rows } = await query(
    `UPDATE users SET reset_token = $1, reset_token_expires = now() + interval '1 hour'
     WHERE email = $2 RETURNING id, email`,
    [token, req.body.email],
  );
  if (rows[0]) {
    sendEmailStub(rows[0].email, 'Reset your password',
      `Reset link: ${process.env.CLIENT_URL || ''}/reset/${token}`);
  }
  // Always respond OK to avoid email enumeration.
  res.json({ message: 'If the account exists, a reset link has been sent.' });
});

export const resetSchema = z.object({
  token: z.string().min(10),
  password: z.string().min(6),
});
export const resetPassword = asyncHandler(async (req, res) => {
  const password_hash = await bcrypt.hash(req.body.password, 10);
  const { rows } = await query(
    `UPDATE users SET password_hash = $1, reset_token = NULL, reset_token_expires = NULL
     WHERE reset_token = $2 AND reset_token_expires > now() RETURNING id`,
    [password_hash, req.body.token],
  );
  if (!rows[0]) throw ApiError.badRequest('Invalid or expired reset token');
  res.json({ message: 'Password updated' });
});

export const changePasswordSchema = z.object({
  current_password: z.string().min(1),
  new_password: z.string().min(6),
});
export const changePassword = asyncHandler(async (req, res) => {
  const { rows } = await query('SELECT password_hash FROM users WHERE id = $1', [req.user.id]);
  const ok = await bcrypt.compare(req.body.current_password, rows[0].password_hash);
  if (!ok) throw ApiError.badRequest('Current password is incorrect');
  const password_hash = await bcrypt.hash(req.body.new_password, 10);
  await query('UPDATE users SET password_hash = $1 WHERE id = $2', [password_hash, req.user.id]);
  res.json({ message: 'Password changed' });
});
