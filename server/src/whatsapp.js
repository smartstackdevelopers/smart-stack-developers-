/* WhatsApp helpers: phone numbers in the form wa.me needs, recording a website opt-in,
   and the email reminder an hour before a booked call. */
import { db } from './db.js';
import { config } from './config.js';
import { sendMail } from './mailer.js';
import { dateTime } from './pages.js';
import { getSettings } from './routes/settings.js';

/* "+44 7700 900123", "07700 900123" (UK assumed), "0044…" → "447700900123"; null when it cannot be a number */
export function waNumber(raw, cc = '44') {
  // "UK +44 07700 900123" (the contact form's country box, then a number typed with its 0): drop that 0
  const s = String(raw || '').trim().replace(/(\+\d{1,3})[\s-]*\(?0\)?\s*(?=\d)/, '$1 ');
  let d = s.replace(/\D/g, '');
  if (!d) return null;
  if (!s.includes('+')) {
    if (d.startsWith('00')) d = d.slice(2);
    else if (d.startsWith('0')) d = cc + d.slice(1);
  }
  return d.length >= 10 && d.length <= 15 ? d : null;
}

/* Someone ticked "send me updates on WhatsApp" on a website form. Fresh consent also brings
   back a number that had opted out. Returns the contact, or null for an unusable number. */
export async function waOptIn({ phone, name = '', email = '', company = '', consent }) {
  const n = waNumber(phone);
  if (!n) return null;
  return db.one(
    `INSERT INTO wa_contacts (phone, name, email, company, consent) VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (phone) DO UPDATE SET status = 'opted_in', consent = EXCLUDED.consent, consent_at = now(), opted_out_at = NULL,
       name = coalesce(nullif(wa_contacts.name, ''), EXCLUDED.name), email = coalesce(nullif(wa_contacts.email, ''), EXCLUDED.email),
       company = coalesce(nullif(wa_contacts.company, ''), EXCLUDED.company), updated_at = now()
     RETURNING *`,
    [n, name.slice(0, 100), email.slice(0, 200), company.slice(0, 120), consent.slice(0, 300)]);
}

/* Email reminders about an hour before each confirmed call. A call booked less than two hours
   ahead gets none (the confirmation has just arrived). Each booking is claimed before sending,
   so a reminder never goes twice. */
export async function sendCallReminders() {
  const s = await getSettings();
  if (!s.booking.remindEmail) return 0;
  const due = await db.rows(`SELECT id FROM bookings WHERE status = 'confirmed' AND reminded_at IS NULL
    AND starts_at > now() + interval '10 minutes' AND starts_at <= now() + interval '70 minutes'
    AND created_at < starts_at - interval '2 hours'`);
  let sent = 0;
  for (const { id } of due) {
    const b = await db.one('UPDATE bookings SET reminded_at = now() WHERE id = $1 AND reminded_at IS NULL RETURNING *', [id]);
    if (!b) continue;
    try {
      await sendMail({
        to: b.email, subject: `Reminder: your call with ${s.company.name} at ${new Date(b.starts_at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/London' })} (UK time)`,
        text: `Hello ${b.name.split(/\s+/)[0]},\n\nA quick reminder: your strategy call is on ${dateTime(b.starts_at)} (UK time), for ${b.minutes} minutes.\n${s.booking.meetingLink ? `\nJoin here: ${s.booking.meetingLink}\n` : ''}\nCan't make it? Please let us know: ${config.siteUrl}/b/${b.token}\n\n${s.company.name}\n`,
      });
      sent += 1;
    } catch (e) {
      if (e.status !== 409) console.error('[reminders]', e.message);
    }
  }
  return sent;
}

export function startReminderWorker() {
  const t = setInterval(() => sendCallReminders().catch((e) => console.error('[reminders]', e.message)), 60000);
  t.unref();
  return t;
}
