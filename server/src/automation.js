/* Emails the system sends by itself (Settings → Automatic emails):
   - a thank-you to whoever sends the contact form,
   - one morning digest for the team (follow-ups due, unanswered enquiries, today's calls, overdue invoices),
   - uptime checks of the website and the API, with an email when something is down and when it is back. */
import { db } from './db.js';
import { config } from './config.js';
import { sendMail } from './mailer.js';
import { getSettings } from './routes/settings.js';
import { totals } from './routes/clients.js';

const TZ = 'Europe/London';
const londonNow = (t = Date.now()) => {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', weekday: 'short' })
    .formatToParts(new Date(t)).filter((x) => x.type !== 'literal').map((x) => [x.type, x.value]));
  return { day: `${p.year}-${p.month}-${p.day}`, hour: Number(p.hour), weekday: p.weekday };
};
const quiet = (where) => (e) => { if (e.status !== 409) console.error(`[${where}]`, e.message); return false; };
const teamEmail = (s, own) => own || s.booking.notifyEmail || s.company.email;
const pounds = (n) => `£${Number(n || 0).toLocaleString('en-GB')}`;

/* ---------- contact form: thank-you to the sender ---------- */
export async function sendAck({ name, email }) {
  const s = await getSettings();
  if (!s.automation.ackOn || !email) return false;
  // only a plain first name goes into the email, so the form cannot be used to mail other text to someone
  const first = String(name || '').trim().split(/\s+/)[0] || '';
  const hello = /^[\p{L}'-]{1,30}$/u.test(first) ? first : 'there';
  return sendMail({
    to: email, subject: `We have your message: ${s.company.name}`,
    text: `Hello ${hello},\n\n${s.automation.ackText.trim()}\n\n${s.company.name}\n${config.siteUrl}\n`,
  }).then(() => true, quiet('ack'));
}

/* ---------- the team's morning digest ---------- */
export async function digestContent() {
  const today = londonNow().day;
  const [due, stale, calls, invoices, wa] = await Promise.all([
    db.rows(`SELECT id, name, service, status, follow_up_on, value_gbp FROM enquiries WHERE follow_up_on <= $1::date
      AND status IN ('new', 'contacted', 'qualified', 'proposal') ORDER BY follow_up_on, id LIMIT 30`, [today]),
    db.rows("SELECT id, name, service, created_at FROM enquiries WHERE status = 'new' AND follow_up_on IS NULL AND created_at < now() - interval '1 day' ORDER BY created_at LIMIT 30"),
    db.rows(`SELECT name, company, starts_at FROM bookings WHERE status = 'confirmed'
      AND (starts_at AT TIME ZONE 'Europe/London')::date = $1::date ORDER BY starts_at`, [today]),
    db.rows(`SELECT i.number, i.items, i.vat_rate, i.due_date, c.name AS client FROM invoices i JOIN clients c ON c.id = i.client_id
      WHERE i.status = 'sent' AND i.due_date < $1::date ORDER BY i.due_date`, [today]),
    db.rows("SELECT name, phone FROM wa_contacts WHERE status = 'opted_in' AND consent_at > now() - interval '1 day' ORDER BY consent_at"),
  ]);
  const time = (d) => new Date(d).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: TZ });
  const parts = [];
  if (calls.length) parts.push(`Calls today (UK time)\n${calls.map((c) => `- ${time(c.starts_at)} ${c.name}${c.company ? `, ${c.company}` : ''}`).join('\n')}`);
  if (due.length) parts.push(`Follow-ups due\n${due.map((e) => `- ${e.name} (${e.service || 'general'}, ${e.status})${e.value_gbp ? `, ${pounds(e.value_gbp)}` : ''}, due ${String(e.follow_up_on).slice(0, 10)}`).join('\n')}`);
  if (stale.length) parts.push(`New enquiries nobody has answered for a day\n${stale.map((e) => `- ${e.name} (${e.service || 'general'})`).join('\n')}`);
  if (invoices.length) parts.push(`Overdue invoices\n${invoices.map((i) => `- ${i.number} ${i.client}: £${(totals(i.items, i.vat_rate).total / 100).toLocaleString('en-GB', { minimumFractionDigits: 2 })}, due ${String(i.due_date).slice(0, 10)}`).join('\n')}`);
  if (wa.length) parts.push(`New WhatsApp opt-ins\n${wa.map((w) => `- ${w.name || ''} +${w.phone}`).join('\n')}`);
  return { counts: { calls: calls.length, due: due.length, stale: stale.length, invoices: invoices.length, wa: wa.length }, text: parts.join('\n\n') };
}

/* once each working day, at the hour set (UK time), and only when there is something to do */
export async function runDigest({ now = Date.now(), force = false } = {}) {
  const s = await getSettings();
  const t = londonNow(now);
  if (!force && (!s.automation.digestOn || ['Sat', 'Sun'].includes(t.weekday) || t.hour < s.automation.digestHour)) return { sent: false };
  const claimed = await db.one(`INSERT INTO job_runs (name, last_day) VALUES ('digest', $1) ON CONFLICT (name) DO UPDATE SET last_day = EXCLUDED.last_day
    WHERE job_runs.last_day < EXCLUDED.last_day RETURNING name`, [t.day]);
  if (!claimed && !force) return { sent: false };
  const d = await digestContent();
  if (!d.text) return { sent: false, empty: true };
  const sent = await sendMail({
    to: teamEmail(s, s.automation.digestTo), subject: `Today at ${s.company.name}: ${Object.entries(d.counts).filter(([, n]) => n).map(([k, n]) => `${n} ${{ calls: 'call', due: 'follow-up', stale: 'unanswered', invoices: 'overdue', wa: 'WhatsApp opt-in' }[k]}${n > 1 && k !== 'stale' ? 's' : ''}`).join(', ')}`,
    text: `Good morning,\n\n${d.text}\n\nOpen the admin: ${config.siteUrl}/admin\n\n(You get this because the morning digest is on in Settings → Automatic emails.)\n`,
  }).then(() => true, quiet('digest'));
  return { sent, counts: d.counts };
}

/* ---------- uptime ---------- */
export const UPTIME_TARGETS = () => [['Website', `${config.siteUrl}/`], ['API', `${config.siteUrl}/api/v1/health`]];

export async function checkUptime({ fetcher = fetch } = {}) {
  const s = await getSettings();
  if (!s.automation.uptimeOn) return [];
  const out = [];
  for (const [target, url] of UPTIME_TARGETS()) {
    const t0 = Date.now();
    let ok = false; let status = null; let error = null;
    try {
      const r = await fetcher(url, { redirect: 'follow', signal: AbortSignal.timeout(15000), headers: { 'user-agent': 'SmartStack-uptime/1.0' } });
      status = r.status; ok = r.status < 400;
      if (!ok) error = `HTTP ${r.status}`;
    } catch (e) { error = String(e.name === 'TimeoutError' ? 'No answer in 15 seconds' : e.message).slice(0, 200); }
    const ms = Date.now() - t0;
    await db.query('INSERT INTO uptime_checks (target, ok, status, ms, error) VALUES ($1, $2, $3, $4, $5)', [target, ok, status, ms, error]);
    const st = await db.one(`INSERT INTO uptime_state (target, fails, down_since) VALUES ($1, $2, $3)
      ON CONFLICT (target) DO UPDATE SET fails = CASE WHEN $4 THEN 0 ELSE uptime_state.fails + 1 END,
        down_since = CASE WHEN $4 THEN NULL ELSE coalesce(uptime_state.down_since, now()) END
      RETURNING *`, [target, ok ? 0 : 1, ok ? null : new Date(), ok]);
    const to = teamEmail(s, s.automation.uptimeTo);
    if (!ok && st.fails >= 2 && !st.alerted) {
      await db.query('UPDATE uptime_state SET alerted = TRUE WHERE target = $1', [target]);
      await sendMail({ to, subject: `DOWN: ${target} of ${s.company.name}`, text: `${target} is not answering properly (${error}).\n\nChecked: ${url}\nDown since about: ${new Date(st.down_since).toUTCString()}\n\nYou will get another email when it is back.\n` }).catch(quiet('uptime'));
    } else if (ok && st.alerted) {
      await db.query('UPDATE uptime_state SET alerted = FALSE WHERE target = $1', [target]);
      await sendMail({ to, subject: `Back up: ${target} of ${s.company.name}`, text: `${target} is answering again (${url}, ${ms} ms).\n` }).catch(quiet('uptime'));
    }
    out.push({ target, ok, status, ms, error });
  }
  await db.query("DELETE FROM uptime_checks WHERE checked_at < now() - interval '30 days'");
  return out;
}

export function startAutomation() {
  const digest = setInterval(() => runDigest().catch((e) => console.error('[digest]', e.message)), 5 * 60000);
  const uptime = setInterval(() => checkUptime().catch((e) => console.error('[uptime]', e.message)), 5 * 60000);
  digest.unref(); uptime.unref();
  return [digest, uptime];
}
