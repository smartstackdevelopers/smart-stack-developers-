/* Sends campaign emails slowly in the background: one email every few seconds, never more
   than the daily limit, only in UK working hours, only to contacts who are still subscribed.
   After a first email is sent, its follow-ups are queued for later (they stop if the person replies). */
import { randomBytes } from 'node:crypto';
import { db } from './db.js';
import { buildEmail, getMailSettings, inWorkHours, sendMail, stepContent } from './mailer.js';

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

// fills the queue with first emails; people queued before are left alone, so restarting a
// campaign never repeats a mail. A scheduled campaign waits until its start time.
export async function queueCampaign(campaign) {
  const { where, args } = audienceWhere(campaign.audience, 3);
  const r = await db.query(
    `INSERT INTO campaign_sends (campaign_id, contact_id, email, step, send_after)
     SELECT $1, id, email, 0, $2 FROM contacts WHERE ${where} ORDER BY id
     ON CONFLICT (campaign_id, contact_id, step) DO NOTHING RETURNING id`, [campaign.id, campaign.send_at || null, ...args]);
  return r.rows.length;
}

export const sentToday = async () => Number((await db.one("SELECT count(*)::int AS n FROM campaign_sends WHERE status = 'sent' AND sent_at >= date_trunc('day', now())")).n);

let busy = false;
let lastAt = 0;
/* One step: sends at most one email. Returns what happened (used by tests).
   force skips the gap and the working-hours check (tests and manual runs only). */
export async function tick({ force = false } = {}) {
  if (busy) return 'busy';
  busy = true;
  try {
    const m = await getMailSettings();
    if (!m.ready) return 'not-set-up';
    if (!force && Date.now() - lastAt < Math.max(5, Number(m.gapSeconds) || 45) * 1000) return 'waiting';
    if (!force && !inWorkHours(m)) return 'outside-hours';
    if ((await sentToday()) >= (Number(m.dailyLimit) || 80)) return 'daily-limit';
    const next = await db.one(
      `SELECT s.id, s.campaign_id, s.contact_id, s.step, s.token, c.subject, c.body, c.followups,
              k.email, k.name, k.company, k.website, k.unsub_token, k.status AS contact_status, k.replied_at AS contact_replied,
              (SELECT f.sent_at FROM campaign_sends f WHERE f.campaign_id = s.campaign_id AND f.contact_id = s.contact_id AND f.step = 0) AS first_sent,
              (SELECT f.message_id FROM campaign_sends f WHERE f.campaign_id = s.campaign_id AND f.contact_id = s.contact_id AND f.step = 0) AS first_id
         FROM campaign_sends s JOIN campaigns c ON c.id = s.campaign_id LEFT JOIN contacts k ON k.id = s.contact_id
        WHERE s.status = 'queued' AND c.status = 'sending' AND (s.send_after IS NULL OR s.send_after <= now())
        ORDER BY c.started_at, s.step, s.id LIMIT 1`);
    if (!next) {
      await finishEmptyCampaigns();
      return 'idle';
    }
    const content = stepContent(next, next.step);
    const replied = next.step > 0 && next.contact_replied && next.first_sent && new Date(next.contact_replied) >= new Date(next.first_sent);
    if (next.contact_status !== 'subscribed' || !content || replied) {
      const why = replied ? 'Replied, so no follow-up' : !content ? 'Follow-up removed from the campaign' : 'Unsubscribed or bounced before sending';
      await db.query("UPDATE campaign_sends SET status = 'skipped', error = $2 WHERE id = $1", [next.id, why]);
    } else {
      lastAt = Date.now();
      const token = next.token || randomBytes(12).toString('hex');
      if (!next.token) await db.query('UPDATE campaign_sends SET token = $2 WHERE id = $1', [next.id, token]);
      try {
        const info = await sendMail(buildEmail(content, next, m, { token, replyTo: next.step > 0 ? next.first_id : null }), m);
        await db.query("UPDATE campaign_sends SET status = 'sent', sent_at = now(), error = NULL, message_id = $2 WHERE id = $1", [next.id, info?.messageId || null]);
        await db.query('UPDATE contacts SET last_sent_at = now() WHERE id = $1', [next.contact_id]);
        // queue the next follow-up, if the campaign has one
        const f = (Array.isArray(next.followups) ? next.followups : [])[next.step];
        if (f) {
          await db.query(
            `INSERT INTO campaign_sends (campaign_id, contact_id, email, step, send_after)
             VALUES ($1, $2, $3, $4, now() + make_interval(days => $5::int))
             ON CONFLICT (campaign_id, contact_id, step) DO NOTHING`,
            [next.campaign_id, next.contact_id, next.email, next.step + 1, Math.max(1, Math.min(30, Number(f.days) || 3))]);
        }
      } catch (e) {
        const permanent = Number(e.responseCode) >= 550 && Number(e.responseCode) < 560;
        // a login, connection or domain problem is not this person's fault: keep them in the queue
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
    await finishEmptyCampaigns(next.campaign_id);
    return 'sent-one';
  } finally { busy = false; }
}

// a sending campaign with nothing left to send (now or later) is done
async function finishEmptyCampaigns(id = null) {
  await db.query(
    `UPDATE campaigns SET status = 'done', finished_at = now(), updated_at = now()
      WHERE status = 'sending' AND automation IS NULL AND ($1::int IS NULL OR id = $1)
        AND NOT EXISTS (SELECT 1 FROM campaign_sends s WHERE s.campaign_id = campaigns.id AND s.status = 'queued')
        AND EXISTS (SELECT 1 FROM campaign_sends s WHERE s.campaign_id = campaigns.id)`, [id]);
}

/* A new subscriber gets the welcome series, when it is switched on (status 'sending'). */
export async function enrollWelcome(contactId) {
  const w = await db.one("SELECT id FROM campaigns WHERE automation = 'welcome' AND status = 'sending'");
  if (!w) return false;
  const c = await db.one("SELECT id, email FROM contacts WHERE id = $1 AND status = 'subscribed'", [contactId]);
  if (!c) return false;
  const r = await db.query(
    `INSERT INTO campaign_sends (campaign_id, contact_id, email, step, send_after) VALUES ($1, $2, $3, 0, now())
     ON CONFLICT (campaign_id, contact_id, step) DO NOTHING RETURNING id`, [w.id, c.id, c.email]);
  return r.rows.length > 0;
}

/* "They replied": no more follow-ups to them, and the reply is counted on the email they answered. */
export async function markReplied(contactId) {
  await db.query('UPDATE contacts SET replied_at = now(), updated_at = now() WHERE id = $1', [contactId]);
  const last = await db.one("SELECT id FROM campaign_sends WHERE contact_id = $1 AND status = 'sent' ORDER BY sent_at DESC LIMIT 1", [contactId]);
  if (last) await db.query('UPDATE campaign_sends SET replied_at = coalesce(replied_at, now()) WHERE id = $1', [last.id]);
  const r = await db.query("UPDATE campaign_sends SET status = 'skipped', error = 'Replied, so no follow-up' WHERE contact_id = $1 AND status = 'queued' AND step > 0 RETURNING id", [contactId]);
  await finishEmptyCampaigns();
  return r.rows.length;
}

export function startCampaignWorker() {
  const t = setInterval(() => tick().catch((e) => console.error('[campaigns]', e.message)), 5000);
  t.unref();
  return t;
}
