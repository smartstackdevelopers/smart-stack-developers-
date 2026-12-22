/* Sends campaign emails slowly in the background: one email every few seconds, never more
   than the daily limit, only to contacts who are still subscribed. */
import { db } from './db.js';
import { buildEmail, getMailSettings, sendMail } from './mailer.js';

// who a campaign goes to: subscribed contacts, and (when tags are chosen) only those with any of them
function audienceWhere(audience = {}, first = 1) {
  const tags = Array.isArray(audience.tags) ? audience.tags.filter(Boolean) : [];
  return tags.length
    ? { where: `status = 'subscribed' AND tags ?| $${first}::text[]`, args: [tags] }
    : { where: "status = 'subscribed'", args: [] };
}
export async function audienceCount(audience) {
  const { where, args } = audienceWhere(audience);
  return Number((await db.one(`SELECT count(*)::int AS n FROM contacts WHERE ${where}`, args)).n);
}
export async function firstOfAudience(audience) {
  const { where, args } = audienceWhere(audience);
  return db.one(`SELECT * FROM contacts WHERE ${where} ORDER BY id LIMIT 1`, args);
}

// fills the queue; people queued before are left alone, so restarting a campaign never repeats a mail
export async function queueCampaign(campaign) {
  const { where, args } = audienceWhere(campaign.audience, 2);
  const r = await db.query(
    `INSERT INTO campaign_sends (campaign_id, contact_id, email)
     SELECT $1, id, email FROM contacts WHERE ${where} ORDER BY id
     ON CONFLICT (campaign_id, contact_id) DO NOTHING RETURNING id`, [campaign.id, ...args]);
  return r.rows.length;
}

export const sentToday = async () => Number((await db.one("SELECT count(*)::int AS n FROM campaign_sends WHERE status = 'sent' AND sent_at >= date_trunc('day', now())")).n);

let busy = false;
let lastAt = 0;
/* One step: sends at most one email. Returns what happened (used by tests). */
export async function tick({ force = false } = {}) {
  if (busy) return 'busy';
  busy = true;
  try {
    const m = await getMailSettings();
    if (!m.ready) return 'not-set-up';
    if (!force && Date.now() - lastAt < Math.max(5, Number(m.gapSeconds) || 45) * 1000) return 'waiting';
    if ((await sentToday()) >= (Number(m.dailyLimit) || 80)) return 'daily-limit';
    const next = await db.one(
      `SELECT s.id, s.campaign_id, s.contact_id, c.subject, c.body, k.email, k.name, k.company, k.website, k.unsub_token, k.status AS contact_status
         FROM campaign_sends s JOIN campaigns c ON c.id = s.campaign_id LEFT JOIN contacts k ON k.id = s.contact_id
        WHERE s.status = 'queued' AND c.status = 'sending'
        ORDER BY c.started_at, s.id LIMIT 1`);
    if (!next) return 'idle';
    if (next.contact_status !== 'subscribed') {
      await db.query("UPDATE campaign_sends SET status = 'skipped', error = 'Unsubscribed or bounced before sending' WHERE id = $1", [next.id]);
    } else {
      lastAt = Date.now();
      try {
        await sendMail(buildEmail(next, next, m), m);
        await db.query("UPDATE campaign_sends SET status = 'sent', sent_at = now(), error = NULL WHERE id = $1", [next.id]);
        await db.query('UPDATE contacts SET last_sent_at = now() WHERE id = $1', [next.contact_id]);
      } catch (e) {
        const permanent = Number(e.responseCode) >= 550 && Number(e.responseCode) < 560;
        // a login or connection problem is not this person's fault: keep them in the queue
        // and pause the campaign, so nothing is lost and it can be resumed once fixed
        const ours = e.code === 'EAUTH' || e.responseCode === 535 || e.code === 'ECONNECTION' || e.code === 'ETIMEDOUT' || e.code === 'ESOCKET'
          || /domain is not verified|sender address rejected|not allowed to send/i.test(String(e.response || e.message));
        await db.query('UPDATE campaign_sends SET status = $3, error = $2 WHERE id = $1', [next.id, String(e.response || e.message).slice(0, 300), ours ? 'queued' : 'failed']);
        if (permanent && !ours) await db.query("UPDATE contacts SET status = 'bounced', updated_at = now() WHERE id = $1", [next.contact_id]);
        if (ours) {
          await db.query("UPDATE campaigns SET status = 'paused', updated_at = now() WHERE id = $1", [next.campaign_id]);
          console.error('[campaigns] paused: mail server refused', e.code || '', e.responseCode || '');
        }
      }
    }
    const left = await db.one("SELECT count(*)::int AS n FROM campaign_sends WHERE campaign_id = $1 AND status = 'queued'", [next.campaign_id]);
    if (!Number(left.n)) await db.query("UPDATE campaigns SET status = 'done', finished_at = now(), updated_at = now() WHERE id = $1 AND status = 'sending'", [next.campaign_id]);
    return 'sent-one';
  } finally { busy = false; }
}

export function startCampaignWorker() {
  const t = setInterval(() => tick().catch((e) => console.error('[campaigns]', e.message)), 5000);
  t.unref();
  return t;
}
