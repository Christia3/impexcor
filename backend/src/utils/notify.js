import { query } from '../config/db.js';

// Creates an in-app notification. Email delivery is stubbed (logged) so the
// system runs without external SMTP credentials.
export async function notify({ userId, type, title, message }) {
  try {
    await query(
      `INSERT INTO notifications (user_id, type, title, message)
       VALUES ($1, $2, $3, $4)`,
      [userId || null, type, title, message || null],
    );
  } catch (err) {
    console.error('Failed to create notification:', err.message);
  }
}

// Notify every user holding one of the given roles.
export async function notifyRoles(roleNames, payload) {
  const { rows } = await query(
    `SELECT u.id FROM users u JOIN roles r ON r.id = u.role_id WHERE r.name = ANY($1)`,
    [roleNames],
  );
  await Promise.all(rows.map((u) => notify({ userId: u.id, ...payload })));
}

export function sendEmailStub(to, subject, body) {
  console.log(`[email] to=${to} subject="${subject}"\n${body}\n`);
}
