/* Strategy calls booked on the website. Opening hours are set in UK time (Settings → Bookings). */
import { Router } from 'express';
import { db } from '../db.js';
import { audit } from '../audit.js';
import { requireAccess } from '../auth.js';
import { config } from '../config.js';
import { sendMail } from '../mailer.js';
import { leadSource } from '../leads.js';
import { bad, clean, clientIp, HttpError, limiter, notFound, page } from '../util.js';
import { dateTime } from '../pages.js';
import { getSettings } from './settings.js';
import { token } from './clients.js';
import { waNumber } from '../whatsapp.js';

const TZ = 'Europe/London';
// how far London is ahead of UTC at a moment, in ms (0 in winter, 1 hour in summer)
function londonOffset(t) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' })
    .formatToParts(new Date(t)).filter((x) => x.type !== 'literal').map((x) => [x.type, Number(x.value)]));
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(t / 1000) * 1000;
}
// a UK wall-clock time ('2026-07-01', 10, 30) as a real moment
export function londonToUtc(date, hour, minute = 0) {
  const [y, m, d] = date.split('-').map(Number);
  const guess = Date.UTC(y, m - 1, d, hour, minute);
  let t = guess - londonOffset(guess);
  t = guess - londonOffset(t);
  return new Date(t);
}
const londonDate = (t) => new Date(t).toLocaleDateString('en-CA', { timeZone: TZ });
const londonWeekday = (date) => ((new Date(`${date}T12:00:00Z`).getUTCDay() + 6) % 7) + 1; // 1 = Monday

export async function freeSlots(b, now = Date.now()) {
  if (!b.open || !b.weekdays.length) return [];
  const earliest = now + b.noticeHours * 3600000;
  const taken = new Set((await db.rows("SELECT starts_at FROM bookings WHERE status = 'confirmed' AND starts_at > now()")).map((r) => new Date(r.starts_at).getTime()));
  const days = [];
  const [y, mo, dd] = londonDate(now).split('-').map(Number);
  for (let i = 0; i <= b.aheadDays; i += 1) {
    const date = new Date(Date.UTC(y, mo - 1, dd + i)).toISOString().slice(0, 10);
    if (!b.weekdays.includes(String(londonWeekday(date))) || (b.closed || []).includes(date)) continue;
    const slots = [];
    for (let m = b.start * 60; m + b.minutes <= b.end * 60; m += b.minutes) {
      const at = londonToUtc(date, Math.floor(m / 60), m % 60).getTime();
      if (at < earliest || taken.has(at)) continue;
      slots.push({ start: new Date(at).toISOString(), time: `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}` });
    }
    if (slots.length) days.push({ date, slots });
  }
  return days;
}

/* calendar invite (.ics) */
const icsTime = (d) => new Date(d).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
const icsText = (s) => String(s || '').replace(/[\\;,]/g, (c) => `\\${c}`).replace(/\r?\n/g, '\\n');
export function ics(b, s, method = 'REQUEST') {
  const end = new Date(new Date(b.starts_at).getTime() + b.minutes * 60000);
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Smart Stack Developers//Bookings//EN', `METHOD:${method}`, 'BEGIN:VEVENT',
    `UID:booking-${b.id}-${b.token.slice(0, 8)}@smartstackdevelopers.com`, `DTSTAMP:${icsTime(new Date())}`, `DTSTART:${icsTime(b.starts_at)}`, `DTEND:${icsTime(end)}`,
    `SUMMARY:${icsText(`Strategy call with ${s.company.name}`)}`, `DESCRIPTION:${icsText(`${b.topic ? `Topic: ${b.topic}\n` : ''}${s.booking.meetingLink ? `Join: ${s.booking.meetingLink}\n` : ''}Change or cancel: ${config.siteUrl}/b/${b.token}`)}`,
    `LOCATION:${icsText(s.booking.meetingLink || 'Online (link to follow)')}`, `ORGANIZER;CN=${icsText(s.company.name)}:mailto:${s.company.email}`,
    `STATUS:${method === 'CANCEL' ? 'CANCELLED' : 'CONFIRMED'}`, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
}

/* ---------- public ---------- */
export const bookingPublic = Router();
const bookLimit = limiter(30, 60 * 60 * 1000);
const emailLimit = limiter(3, 24 * 60 * 60 * 1000);

bookingPublic.get('/booking/slots', async (_req, res) => {
  const s = await getSettings();
  res.set('Cache-Control', 'no-store');
  res.json({ open: s.booking.open, minutes: s.booking.minutes, days: await freeSlots(s.booking) });
});

bookingPublic.post('/bookings', async (req, res) => {
  if (!bookLimit(clientIp(req))) throw new HttpError(429, 'Too many bookings from here. Please email us instead.');
  if (req.body?.website) return res.status(201).json({ ok: true }); // honeypot
  const s = await getSettings();
  if (!s.booking.open) throw new HttpError(409, 'Booking is closed at the moment. Please use the contact form.');
  const d = clean(req.body, {
    name: { type: 'text', min: 2, max: 100, required: true }, email: { type: 'email', required: true }, company: { type: 'text', max: 120 },
    phone: { type: 'text', max: 40 }, topic: { type: 'long', max: 1000 }, start: { type: 'text', max: 40, required: true },
    wa_reminder: { type: 'bool' },
  });
  if (!emailLimit(d.email)) throw new HttpError(429, 'You already have bookings with us. Please email us to change them.');
  const at = new Date(d.start).getTime();
  const valid = (await freeSlots(s.booking)).some((x) => x.slots.some((sl) => new Date(sl.start).getTime() === at));
  if (!Number.isFinite(at) || !valid) throw new HttpError(409, 'That time is no longer free. Please pick another.');
  let b;
  try {
    b = await db.one('INSERT INTO bookings (name, email, company, phone, topic, starts_at, minutes, token, ip, wa_reminder) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *',
      [d.name, d.email, d.company, d.phone, d.topic, new Date(at), s.booking.minutes, token(), clientIp(req), d.wa_reminder && !!waNumber(d.phone)]);
  } catch (e) {
    if (e.code === '23505') throw new HttpError(409, 'Someone booked that time a moment ago. Please pick another.');
    throw e;
  }
  // every call also shows in the sales pipeline
  const src = await leadSource(req.body);
  const enq = await db.one(
    "INSERT INTO enquiries (name, email, phone, service, message, page, ip, status, follow_up_on, source, utm, referred_by) VALUES ($1, $2, $3, 'Strategy call', $4, '/book', $5, 'new', $6, $7, $8, $9) RETURNING id",
    [d.name, d.email, d.phone, `Booked a ${s.booking.minutes}-minute call for ${dateTime(b.starts_at)} (UK time).${d.company ? `\nCompany: ${d.company}` : ''}${d.topic ? `\n\n${d.topic}` : ''}`, clientIp(req), londonDate(at),
      src.source, JSON.stringify(src.utm), src.referredBy]);
  await db.query('UPDATE bookings SET enquiry_id = $2 WHERE id = $1', [b.id, enq.id]);
  await audit({ ip: req.ip }, 'create', 'booking', b.id, `${d.name} booked a call for ${dateTime(b.starts_at)}`);
  // the visitor's confirmation: the page says whether it really went (sending may not be set up yet);
  // the booking stands either way
  const quiet = (e) => { if (e.status !== 409) console.error('[booking] email failed:', e.message); };
  const confirm = sendMail({
    to: d.email, subject: `Your call with ${s.company.name}: ${dateTime(b.starts_at)}`,
    text: `Hello ${d.name.split(/\s+/)[0]},\n\nThank you for booking a strategy call. It is on ${dateTime(b.starts_at)} (UK time), for ${b.minutes} minutes.\n${s.booking.meetingLink ? `Join here: ${s.booking.meetingLink}\n` : 'We will email you the meeting link before the call.\n'}\nNeed to cancel? ${config.siteUrl}/b/${b.token}\n\n${s.company.name}\n`,
    icalEvent: { method: 'REQUEST', filename: 'call.ics', content: ics(b, s) },
  }).then(() => true, (e) => { quiet(e); return false; });
  const emailed = await Promise.race([confirm, new Promise((ok) => setTimeout(ok, 8000, false))]);
  res.status(201).json({ ok: true, when: dateTime(b.starts_at), manage: `${config.siteUrl}/b/${b.token}`, emailed });

  sendMail({
    to: s.booking.notifyEmail || s.company.email, subject: `New call booked: ${d.name}, ${dateTime(b.starts_at)}`,
    text: `${d.name} (${d.email}${d.company ? `, ${d.company}` : ''}) booked a call for ${dateTime(b.starts_at)}.\n${d.topic ? `\nTopic: ${d.topic}\n` : ''}\n${config.siteUrl}/admin/bookings\n`,
    icalEvent: { method: 'REQUEST', filename: 'call.ics', content: ics(b, s) },
  }).catch(quiet);
});

/* ---------- admin ---------- */
export const bookingAdmin = Router();
bookingAdmin.use(requireAccess('enquiries'));
bookingAdmin.get('/', async (req, res) => {
  const { page: p, size, offset } = page(req.query);
  const when = req.query.when === 'past' ? 'starts_at < now() ORDER BY starts_at DESC' : "starts_at >= now() - interval '1 hour' ORDER BY starts_at";
  const total = Number((await db.one(`SELECT count(*)::int AS n FROM bookings WHERE ${when.split(' ORDER')[0]}`)).n);
  const rows = await db.rows(`SELECT id, name, email, company, phone, topic, starts_at, minutes, status, enquiry_id, created_at, wa_reminder, reminded_at, wa_reminded_at FROM bookings WHERE ${when} LIMIT $1 OFFSET $2`, [size, offset]);
  res.json({ rows, total, page: p, size });
});
// the team sent the WhatsApp reminder the visitor asked for (WhatsApp opened in their browser)
bookingAdmin.post('/:id/wa-reminded', async (req, res) => {
  const d = clean(req.body, { body: { type: 'long', min: 1, max: 4000, required: true } });
  const b = await db.one('SELECT * FROM bookings WHERE id = $1', [Number(req.params.id) || 0]);
  if (!b) throw notFound();
  const phone = waNumber(b.phone);
  if (!b.wa_reminder || !phone) throw bad('This visitor did not ask for a WhatsApp reminder');
  await db.query("INSERT INTO wa_messages (kind, booking_id, phone, body, user_id) VALUES ('reminder', $1, $2, $3, $4)", [b.id, phone, d.body, req.user.id]);
  res.json(await db.one('UPDATE bookings SET wa_reminded_at = now() WHERE id = $1 RETURNING id, wa_reminded_at', [b.id]));
});
bookingAdmin.patch('/:id', async (req, res) => {
  const d = clean(req.body, { status: { type: 'enum', values: ['confirmed', 'cancelled', 'done', 'no_show'], required: true } });
  const b = await db.one(`UPDATE bookings SET status = $2, cancelled_at = CASE WHEN $2 = 'cancelled' THEN now() ELSE cancelled_at END WHERE id = $1 RETURNING *`, [Number(req.params.id) || 0, d.status])
    .catch((e) => { if (e.code === '23505') throw bad('Another call is already confirmed at that time'); throw e; });
  if (!b) throw notFound();
  await audit(req, 'update', 'booking', b.id, `Call with ${b.name} marked ${d.status.replace('_', '-')}`);
  if (d.status === 'cancelled' && req.body?.tell && new Date(b.starts_at) > new Date()) {
    const s = await getSettings();
    sendMail({
      to: b.email, subject: `Your call on ${dateTime(b.starts_at)} is cancelled`,
      text: `Hello ${b.name.split(/\s+/)[0]},\n\nWe are sorry, we have to cancel the call on ${dateTime(b.starts_at)}. Please pick a new time here: ${config.siteUrl}/book\n\n${s.company.name}\n`,
      icalEvent: { method: 'CANCEL', filename: 'call.ics', content: ics(b, s, 'CANCEL') },
    }).catch(() => {});
  }
  res.json(b);
});
