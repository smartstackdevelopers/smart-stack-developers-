/* Writes one line to the activity log. Never throws: logging must not break the action. */
import { db } from './db.js';
import { clientIp } from './util.js';

export async function audit(req, action, entity, entityId, summary) {
  try {
    const user = req.user || null;
    const ip = req.ip !== undefined ? clientIp(req) : null;
    await db.query(
      'INSERT INTO audit_log (user_id, user_name, action, entity, entity_id, summary, ip) VALUES ($1, $2, $3, $4, $5, $6, $7)',
      [user?.id || null, user?.name || null, action, entity, entityId == null ? null : String(entityId), summary ? String(summary).slice(0, 500) : null, ip],
    );
  } catch (e) {
    console.error('[audit]', e.message);
  }
}
