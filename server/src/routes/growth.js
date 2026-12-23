/* Growth tools: the cost calculator, service + city pages, events, client referral links,
   and the "where do our deals come from" report. */
import express, { Router } from 'express';
import { db } from '../db.js';
import { audit } from '../audit.js';
import { requireAccess } from '../auth.js';
import { config } from '../config.js';
import { sendMail } from '../mailer.js';
import { EVENT_FIELDS, eventCard, eventFull, LANDING_FIELDS, landingFull } from '../content.js';
import { budgetBand, CALC, describe, estimate, label, leadSource, serviceOf } from '../leads.js';
import { dateTime, esc, layout, letterhead, longDate, nl2br, sendPage, simplePage } from '../pages.js';
import { bad, clean, clientIp, HttpError, limiter, notFound, page } from '../util.js';
import { crudRoutes } from './crud.js';
import { getSettings } from './settings.js';
import { token } from './clients.js';
import { requestSubscription } from './public.js';
import { waOptIn } from '../whatsapp.js';

const okToken = (t) => /^[a-f0-9]{36}$/.test(String(t));
const form = express.urlencoded({ extended: false, limit: '4kb' });
const pounds = (n) => `£${Number(n).toLocaleString('en-GB')}`;
const cache = (res, s = 60) => res.set('Cache-Control', `public, max-age=${s}, stale-while-revalidate=300`);
// send without failing the request; true when it went
const trySend = (msg) => sendMail(msg).then(() => true, (e) => { if (e.status !== 409) console.error('[mail]', e.message); return false; });
const within = (p, ms = 8000) => Promise.race([p, new Promise((ok) => setTimeout(ok, ms, false))]);

export const growthPublic = Router();

/* ---------- cost calculator ---------- */
growthPublic.get('/calculator', async (_req, res) => {
  const s = await getSettings();
  cache(res, 120);
  res.json({ ...s.calculator, options: CALC });
});

const estLimit = limiter(8, 60 * 60 * 1000);
growthPublic.post('/estimates', async (req, res) => {
  const ip = clientIp(req);
  if (!estLimit(ip)) throw new HttpError(429, 'Too many requests from here. Please email us instead.');
  if (req.body?.website) return res.status(201).json({ ok: true }); // honeypot
  const s = await getSettings();
  if (!s.calculator.open) throw new HttpError(409, 'The calculator is closed right now. Please use the contact form.');
  const d = clean(req.body, {
    name: { type: 'text', max: 100, required: true, min: 2 }, email: { type: 'email', required: true },
    company: { type: 'text', max: 120 }, phone: { type: 'text', max: 40 }, notes: { type: 'long', max: 2000 }, updates: { type: 'bool' }, whatsapp: { type: 'bool' },
  });
  const e = estimate(req.body?.answers, s.calculator);
  if (!e) throw bad('Choose what you would like to build', { type: 'Choose one' });
  const src = await leadSource(req.body);
  const t = token();
  const lines = describe(e.answers);
  const range = `${pounds(e.low)} to ${pounds(e.high)}`;
  const weeks = `${e.weeksLow} to ${e.weeksHigh} weeks`;
  const message = [`Used the cost calculator: ${range}, about ${weeks}.`, ...lines, d.company && `Company: ${d.company}`, d.notes && `\n${d.notes}`].filter(Boolean).join('\n');
  const enq = await db.one(
    `INSERT INTO enquiries (name, email, phone, service, budget, message, page, ip, status, source, utm, referred_by)
     VALUES ($1, $2, $3, $4, $5, $6, '/cost-calculator', $7, 'new', $8, $9, $10) RETURNING id`,
    [d.name, d.email, d.phone, serviceOf(e.answers.type), budgetBand((e.low + e.high) / 2), message, ip, src.source, JSON.stringify(src.utm), src.referredBy]);
  await db.query(
    `INSERT INTO estimates (token, name, email, company, phone, notes, answers, low_gbp, high_gbp, weeks_low, weeks_high, enquiry_id)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
    [t, d.name, d.email, d.company, d.phone, d.notes, JSON.stringify(e.answers), e.low, e.high, e.weeksLow, e.weeksHigh, enq.id]);
  await audit({ ip: req.ip }, 'create', 'enquiry', enq.id, `${d.name} asked for a cost estimate (${range})`);
  const url = `${config.siteUrl}/estimate/${t}`;
  const emailed = await within(trySend({
    to: d.email, subject: `Your project estimate from ${s.company.name}`,
    text: `Hello ${d.name.split(/\s+/)[0]},\n\nThank you for using our cost calculator. Your rough estimate:\n\n${range} (excluding VAT), about ${weeks}.\n\n${lines.join('\n')}\n\nYour estimate, ready to print or save as PDF:\n${url}\n\nThis is a guide, not a quote. A senior engineer will look at it and reply within one business day. If you would like to talk it through, book a free call: ${config.siteUrl}/book\n\n${s.company.name}\n`,
  }));
  trySend({
    to: s.booking.notifyEmail || s.company.email, subject: `Cost estimate: ${d.name}, ${range}`,
    text: `${d.name} (${d.email}${d.company ? `, ${d.company}` : ''}) used the calculator.\n\n${message}\n\nSource: ${src.source}\nEstimate: ${url}\nEnquiry: ${config.siteUrl}/admin/enquiries\n`,
  });
  if (d.updates) requestSubscription({ email: d.email, name: d.name, page: '/cost-calculator', ip }).catch(() => {});
  if (d.whatsapp) await waOptIn({ phone: d.phone, name: d.name, email: d.email, company: d.company, consent: 'Ticked "send me updates on WhatsApp" on the cost calculator' }).catch(() => null);
  res.status(201).json({ ok: true, url, low: e.low, high: e.high, weeksLow: e.weeksLow, weeksHigh: e.weeksHigh, emailed });
});

/* ---------- service + city pages ---------- */
growthPublic.get('/landing', async (_req, res) => {
  const rows = await db.rows("SELECT * FROM landing_pages WHERE status = 'published' ORDER BY city, title");
  cache(res);
  res.json(rows.map((l) => { const { body: _b, faqs: _f, ...card } = landingFull(l); return card; }));
});
growthPublic.get('/landing/:slug', async (req, res) => {
  const l = await db.one("SELECT * FROM landing_pages WHERE slug = $1 AND status = 'published'", [req.params.slug]);
  if (!l) throw notFound('Page not found');
  cache(res);
  res.json(landingFull(l));
});

/* ---------- events ---------- */
const LIVE_EVENT = "status IN ('published', 'cancelled') AND starts_at IS NOT NULL";
const taken = (id) => db.one("SELECT count(*)::int AS n FROM event_signups WHERE event_id = $1 AND status <> 'cancelled'", [id]).then((r) => Number(r.n));
growthPublic.get('/events', async (_req, res) => {
  const rows = await db.rows(`SELECT * FROM events WHERE ${LIVE_EVENT} AND starts_at > now() - interval '180 days' ORDER BY starts_at`);
  cache(res);
  res.json(rows.map(eventCard));
});
growthPublic.get('/events/:slug', async (req, res) => {
  const e = await db.one(`SELECT * FROM events WHERE slug = $1 AND ${LIVE_EVENT}`, [req.params.slug]);
  if (!e) throw notFound('Event not found');
  const n = e.capacity ? await taken(e.id) : 0;
  res.set('Cache-Control', 'no-store');
  res.json({ ...eventFull(e), spotsLeft: e.capacity ? Math.max(0, e.capacity - n) : null });
});

const icsTime = (d) => new Date(d).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
const icsText = (s) => String(s || '').replace(/[\\;,]/g, (c) => `\\${c}`).replace(/\r?\n/g, '\\n');
function eventIcs(e, r, method = 'REQUEST') {
  const end = new Date(new Date(e.starts_at).getTime() + e.minutes * 60000);
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Smart Stack Developers//Events//EN', `METHOD:${method}`, 'BEGIN:VEVENT',
    `UID:event-${e.id}-${r.token.slice(0, 8)}@smartstackdevelopers.com`, `DTSTAMP:${icsTime(new Date())}`, `DTSTART:${icsTime(e.starts_at)}`, `DTEND:${icsTime(end)}`,
    `SUMMARY:${icsText(e.title)}`, `DESCRIPTION:${icsText(`${e.join_link ? `Join: ${e.join_link}\n` : ''}Your place: ${config.siteUrl}/e/${r.token}`)}`,
    `LOCATION:${icsText(e.join_link || e.place)}`, `STATUS:${method === 'CANCEL' ? 'CANCELLED' : 'CONFIRMED'}`, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
}

const regLimit = limiter(20, 60 * 60 * 1000);
growthPublic.post('/events/:slug/register', async (req, res) => {
  const ip = clientIp(req);
  if (!regLimit(ip)) throw new HttpError(429, 'Too many registrations from here. Please email us instead.');
  if (req.body?.website) return res.status(201).json({ ok: true });
  const e = await db.one("SELECT * FROM events WHERE slug = $1 AND status = 'published' AND starts_at > now()", [req.params.slug]);
  if (!e) throw new HttpError(409, 'Registration for this event has closed.');
  const d = clean(req.body, { name: { type: 'text', max: 100, required: true, min: 2 }, email: { type: 'email', required: true }, company: { type: 'text', max: 120 }, updates: { type: 'bool' } });
  const old = await db.one('SELECT * FROM event_signups WHERE event_id = $1 AND email = $2', [e.id, d.email]);
  if (old?.status === 'registered' || old?.status === 'attended') return res.status(201).json({ ok: true, already: true, when: dateTime(e.starts_at) });
  if (e.capacity && (await taken(e.id)) >= e.capacity) throw new HttpError(409, 'Sorry, this event is full.');
  const r = old
    ? await db.one("UPDATE event_signups SET status = 'registered', name = $2, company = $3 WHERE id = $1 RETURNING *", [old.id, d.name, d.company])
    : await db.one('INSERT INTO event_signups (event_id, name, email, company, token) VALUES ($1, $2, $3, $4, $5) RETURNING *', [e.id, d.name, d.email, d.company, token()]);
  await audit({ ip: req.ip }, 'create', 'event', e.id, `${d.name} registered for "${e.title}"`);
  const s = await getSettings();
  const emailed = await within(trySend({
    to: d.email, subject: `You are registered: ${e.title}`,
    text: `Hello ${d.name.split(/\s+/)[0]},\n\nYou are registered for ${e.title}.\n\nWhen: ${dateTime(e.starts_at)} (UK time), ${e.minutes} minutes\nWhere: ${e.place}\n${e.join_link ? `Join link: ${e.join_link}\n` : 'We will email you the joining details before the event.\n'}\nCan't come? Free your place here: ${config.siteUrl}/e/${r.token}\n\n${s.company.name}\n`,
    icalEvent: { method: 'REQUEST', filename: 'event.ics', content: eventIcs(e, r) },
  }));
  if (d.updates) requestSubscription({ email: d.email, name: d.name, page: `/events/${e.slug}`, ip }).catch(() => {});
  res.status(201).json({ ok: true, when: dateTime(e.starts_at), emailed, manage: `${config.siteUrl}/e/${r.token}` });
});

/* the registration page from the email: see it, or free the place */
const signupPage = async (res, r) => {
  const s = await getSettings();
  const e = await db.one('SELECT * FROM events WHERE id = $1', [r.event_id]);
  const past = new Date(e.starts_at) < new Date();
  const state = r.status === 'cancelled' ? '<div class="banner no">You have freed your place. Thank you for letting us know.</div>'
    : e.status === 'cancelled' ? '<div class="banner no">This event has been cancelled. Sorry for the change of plan.</div>'
      : '<div class="banner ok">You are registered.</div>';
  const cancel = r.status === 'registered' && !past && e.status === 'published'
    ? '<form method="post" class="actions"><button class="btn alt" type="submit">I can\'t come: free my place</button></form>' : '';
  sendPage(res, simplePage(s.company, e.title, `${state}<b>${esc(dateTime(e.starts_at))}</b> (UK time), ${e.minutes} minutes<br>${esc(e.place)}${r.status === 'registered' && e.join_link ? `<br><a href="${esc(e.join_link)}">Join link</a>` : ''}<br><br>Registered as ${esc(r.name)} (${esc(r.email)}).`, cancel));
};
const notFoundPage = async (res) => sendPage(res, simplePage((await getSettings()).company, 'Link not found', 'This link is not valid. Please check the email we sent you.'), 404);
growthPublic.get('/e/:token', async (req, res) => {
  const r = okToken(req.params.token) ? await db.one('SELECT * FROM event_signups WHERE token = $1', [req.params.token]) : null;
  if (!r) return notFoundPage(res);
  await signupPage(res, r);
});
growthPublic.post('/e/:token', form, async (req, res) => {
  if (!okToken(req.params.token)) return notFoundPage(res);
  const r = await db.one("UPDATE event_signups s SET status = 'cancelled' FROM events e WHERE s.token = $1 AND s.status = 'registered' AND e.id = s.event_id AND e.starts_at > now() RETURNING s.*", [req.params.token])
    || await db.one('SELECT * FROM event_signups WHERE token = $1', [req.params.token]);
  if (!r) return notFoundPage(res);
  await signupPage(res, r);
});

/* the estimate as a printable page (Print → Save as PDF) */
growthPublic.get('/estimate/:token', async (req, res) => {
  const x = okToken(req.params.token) ? await db.one('SELECT * FROM estimates WHERE token = $1', [req.params.token]) : null;
  if (!x) return notFoundPage(res);
  const s = await getSettings();
  const a = x.answers || {};
  const rows = [['What', `${label('types', a.type)} (${label('sizes', a.size).toLowerCase()})`], ['Extras', (a.extras || []).map((k) => label('extras', k)).join(', ') || 'None'],
    ['Design', a.design === 'custom' ? 'Fully custom' : 'Standard, from a proven layout'], ['Timeline', a.rush ? 'Urgent' : 'Normal']];
  sendPage(res, layout({
    title: 'Project estimate', company: s.company, print: true,
    body: `${letterhead(s.company, s.billing, `<h1>Project estimate</h1><span class="muted">${esc(longDate(x.created_at))}</span>`)}
<p>Prepared for <b>${esc(x.name)}</b>${x.company ? `, ${esc(x.company)}` : ''}</p>
<table><tbody>${rows.map(([k, v]) => `<tr><th style="width:30%">${esc(k)}</th><td>${esc(v)}</td></tr>`).join('')}</tbody></table>
<div class="grid" style="margin-top:22px"><div class="box"><span class="muted">Rough cost (excluding VAT)</span><br><b style="font-size:22px;color:#05193b">${esc(pounds(x.low_gbp))} to ${esc(pounds(x.high_gbp))}</b></div>
<div class="box"><span class="muted">Rough timeline</span><br><b style="font-size:22px;color:#05193b">${x.weeks_low} to ${x.weeks_high} weeks</b></div></div>
${x.notes ? `<h2>Your notes</h2><p>${nl2br(x.notes)}</p>` : ''}
<h2>What happens next</h2><p>A senior engineer reads every estimate and replies within one business day with questions and a clearer plan. The final price comes in a written quote after a short call, once we understand the details.</p>
<p class="actions noprint"><a class="btn" href="${esc(config.siteUrl)}/book">Book a free 30-minute call</a><a class="btn alt" href="mailto:${esc(s.company.email)}">Email us</a></p>
<p class="muted" style="margin-top:26px">This estimate is a guide from our online calculator, not a quote or an offer. Prices depend on the final scope.</p>`,
  }));
});

/* ---------- admin ---------- */
export const growthAdmin = Router();

growthAdmin.use('/landing', requireAccess('posts'), crudRoutes({ table: 'landing_pages', entity: 'landing page', fields: LANDING_FIELDS, search: ['title', 'city'], order: 'city ASC, title ASC' }));

const ev = Router();
ev.use(requireAccess('marketing'));
ev.get('/:id/signups', async (req, res) => {
  res.json(await db.rows('SELECT id, name, email, company, status, created_at FROM event_signups WHERE event_id = $1 ORDER BY created_at', [Number(req.params.id) || 0]));
});
ev.get('/:id/signups.csv', async (req, res) => {
  const e = await db.one('SELECT title, slug FROM events WHERE id = $1', [Number(req.params.id) || 0]);
  if (!e) throw notFound();
  const rows = await db.rows('SELECT name, email, company, status, created_at FROM event_signups WHERE event_id = $1 ORDER BY created_at', [Number(req.params.id)]);
  const cell = (v) => { let s = v == null ? '' : String(v); if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; return `"${s.replace(/"/g, '""')}"`; };
  await audit(req, 'export', 'event', Number(req.params.id), `Exported ${rows.length} registrations for "${e.title}"`);
  res.set('Content-Type', 'text/csv; charset=utf-8').set('Content-Disposition', `attachment; filename="${e.slug}-registrations.csv"`);
  res.send(`\uFEFF${[['Name', 'Email', 'Company', 'Status', 'Registered'].join(','), ...rows.map((r) => [r.name, r.email, r.company, r.status, new Date(r.created_at).toISOString()].map(cell).join(','))].join('\r\n')}`);
});
ev.patch('/signups/:sid', async (req, res) => {
  const d = clean(req.body, { status: { type: 'enum', values: ['registered', 'cancelled', 'attended'], required: true } });
  const r = await db.one('UPDATE event_signups SET status = $2 WHERE id = $1 RETURNING *', [Number(req.params.sid) || 0, d.status]);
  if (!r) throw notFound();
  await audit(req, 'update', 'event', r.event_id, `${r.name}: registration ${d.status}`);
  res.json(r);
});
// a message to everyone registered (joining details, a reminder, a change)
ev.post('/:id/email', async (req, res) => {
  const e = await db.one('SELECT * FROM events WHERE id = $1', [Number(req.params.id) || 0]);
  if (!e) throw notFound();
  const d = clean(req.body, { subject: { type: 'text', max: 200, required: true }, body: { type: 'long', max: 10000, required: true, min: 5 } });
  const list = await db.rows("SELECT name, email, token FROM event_signups WHERE event_id = $1 AND status = 'registered' ORDER BY id LIMIT 500", [e.id]);
  if (!list.length) throw bad('Nobody is registered yet');
  let sent = 0;
  for (const r of list) {
    try {
      await sendMail({ to: r.email, subject: d.subject, text: `${d.body.replace(/\{\{\s*first_name\s*\}\}/g, r.name.split(/\s+/)[0])}\n\n--\nYour registration: ${config.siteUrl}/e/${r.token}\n` });
      sent += 1;
    } catch (x) {
      if (x.status === 409) throw new HttpError(409, 'Email sending is not set up yet (Settings → Email sending).');
      console.error('[events] email failed:', x.message);
    }
  }
  await audit(req, 'create', 'event', e.id, `Emailed ${sent} people registered for "${e.title}"`);
  res.json({ sent, of: list.length });
});
growthAdmin.use('/events', ev, requireAccess('marketing'), crudRoutes({
  table: 'events', entity: 'event', fields: EVENT_FIELDS, search: ['title', 'place'], order: 'starts_at DESC NULLS FIRST, id DESC',
  listExtra: ", (SELECT count(*)::int FROM event_signups s WHERE s.event_id = events.id AND s.status <> 'cancelled') AS registered",
}));

// calculator estimates (each is also an enquiry)
growthAdmin.get('/estimates', requireAccess('enquiries'), async (req, res) => {
  const { page: p, size, offset } = page(req.query);
  const total = Number((await db.one('SELECT count(*)::int AS n FROM estimates')).n);
  const rows = await db.rows('SELECT x.id, x.token, x.name, x.email, x.company, x.answers, x.low_gbp, x.high_gbp, x.weeks_low, x.weeks_high, x.enquiry_id, x.created_at, e.status FROM estimates x LEFT JOIN enquiries e ON e.id = x.enquiry_id ORDER BY x.created_at DESC LIMIT $1 OFFSET $2', [size, offset]);
  res.json({ rows: rows.map((r) => ({ ...r, url: `${config.siteUrl}/estimate/${r.token}`, token: undefined })), total, page: p, size });
});

// where leads and won deals come from
growthAdmin.get('/lead-sources', requireAccess('enquiries'), async (req, res) => {
  const days = Math.min(730, Math.max(7, Number(req.query.days) || 90));
  const rows = await db.rows(`SELECT coalesce(nullif(source, ''), 'Not recorded') AS source,
      count(*)::int AS leads,
      count(*) FILTER (WHERE status = 'won')::int AS won,
      coalesce(sum(value_gbp) FILTER (WHERE status = 'won'), 0)::int AS won_value,
      coalesce(sum(value_gbp) FILTER (WHERE status IN ('new', 'contacted', 'qualified', 'proposal')), 0)::int AS open_value
    FROM enquiries WHERE status <> 'spam' AND created_at > now() - make_interval(days => $1::int)
    GROUP BY 1 ORDER BY leads DESC, 1`, [days]);
  const campaigns = await db.rows(`SELECT utm->>'utm_campaign' AS campaign, count(*)::int AS leads, count(*) FILTER (WHERE status = 'won')::int AS won
    FROM enquiries WHERE status <> 'spam' AND utm ? 'utm_campaign' AND created_at > now() - make_interval(days => $1::int) GROUP BY 1 ORDER BY 2 DESC LIMIT 10`, [days]);
  res.json({ days, rows, campaigns });
});

// a client's referral link
const refCode = (name) => `${String(name || 'client').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '').slice(0, 10) || 'client'}-${token().slice(0, 5)}`;
growthAdmin.get('/clients/:id/referrals', requireAccess('clients'), async (req, res) => {
  const c = await db.one('SELECT id, ref_code FROM clients WHERE id = $1', [Number(req.params.id) || 0]);
  if (!c) throw notFound();
  const rows = await db.rows('SELECT id, name, status, value_gbp, created_at FROM enquiries WHERE referred_by = $1 ORDER BY created_at DESC LIMIT 50', [c.id]);
  res.json({ code: c.ref_code, link: c.ref_code ? `${config.siteUrl}/?ref=${c.ref_code}` : null, rows });
});
growthAdmin.post('/clients/:id/referrals', requireAccess('clients'), async (req, res) => {
  const c = await db.one('SELECT id, name, company, ref_code FROM clients WHERE id = $1', [Number(req.params.id) || 0]);
  if (!c) throw notFound();
  const code = c.ref_code || refCode(c.company || c.name);
  if (!c.ref_code) {
    await db.query('UPDATE clients SET ref_code = $2, updated_at = now() WHERE id = $1', [c.id, code]);
    await audit(req, 'update', 'client', c.id, `Made a referral link for ${c.name}`);
  }
  res.json({ code, link: `${config.siteUrl}/?ref=${code}` });
});
