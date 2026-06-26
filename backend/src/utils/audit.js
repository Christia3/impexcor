import { query } from '../config/db.js';

// Best-effort audit logging; never blocks the request flow.
export async function logAudit({ userId, action, entity, entityId, metadata, ip }) {
  try {
    await query(
      `INSERT INTO audit_logs (user_id, action, entity, entity_id, metadata, ip_address)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [userId || null, action, entity || null, entityId ? String(entityId) : null, metadata || null, ip || null],
    );
  } catch (err) {
    console.error('Failed to write audit log:', err.message);
  }
}
