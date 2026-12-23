/* The marketer portal API (/api/v1/partner). Marketers are not staff: their own table, their
   own cookie signed with a key of its own (a marketer session can never pass as a staff one),
   and every query below is limited to the signed-in marketer. */
import { createHash, randomBytes } from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { Router } from 'express';
import { config, PROD } from '../config.js';
import { db } from '../db.js';
import { checkPasswordRules, hashPassword } from '../auth.js';
import { sendMail } from '../mailer.js';
import { bad, clean, clientIp, HttpError, limiter, notFound, page } from '../util.js';
import { getSettings } from './settings.js';
import {
  activity, balances, effectiveRate, filesOf, findDuplicates, insertNumbered, LEAD_LABELS, leadKeys, notify, notifyTeam,
  OPEN_LEAD, partnerUpload, RESOURCE_CATEGORIES, saveFile, sendCsv, sendFile, TICKET_CATEGORIES,
} from '../partners.js';

const COOKIE = 'ss_partner';
const SECRET = createHash('sha256').update(`${config.jwtSecret}:partner-portal`).digest('hex');
const MAX_FAILS = 5;
const LOCK_MINUTES = 15;
const DUMMY_HASH = bcrypt.hashSync('not-a-real-partner-password', 12);
const registerLimit = limiter(5, 60 * 60 * 1000);
const loginLimit = limiter(10, 15 * 60 * 1000);
const forgotLimit = limiter(5, 60 * 60 * 1000);
const leadLimit = limiter(40, 24 * 60 * 60 * 1000);
const ticketLimit = limiter(20, 24 * 60 * 60 * 1000);
const id = (req) => Number(req.params.id) || 0;
const sha = (s) => createHash('sha256').update(String(s)).digest('hex');
const cookieOpts = () => ({ httpOnly: true, secure: PROD, sameSite: 'strict', path: '/api', maxAge: config.sessionHours * 3600 * 1000 });
export const referralLink = (code) => `${config.siteUrl}/?mk=${String(code).toLowerCase()}`;

export const publicMarketer = (m) => ({
  id: m.id, appNo: m.app_no, code: m.code, status: m.status, name: m.name, email: m.email, phone: m.phone, whatsapp: m.whatsapp,
  country: m.country, city: m.city, address: m.address, experience: m.experience, skills: m.skills, social: m.social, portfolio: m.portfolio,
  salesExperience: m.sales_experience, channels: m.channels, intro: m.intro, reviewNote: m.review_note, payoutMethod: m.payout_method,
  payoutDetails: m.payout_details, referralLink: m.code ? referralLink(m.code) : '', createdAt: m.created_at, lastLoginAt: m.last_login_at,
});

export const partnerRoutes = Router();
partnerRoutes.use((req, res, next) => {
  res.set('Cache-Control', 'no-store');
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  if (req.get('x-requested-with') !== 'ss-partner') return next(new HttpError(403, 'Missing request header'));
  const origin = req.get('origin');
  if (origin && !config.origins.includes(origin)) return next(new HttpError(403, 'Origin not allowed'));
  next();
});

function signIn(res, m) {
  res.cookie(COOKIE, jwt.sign({ sub: m.id, v: m.token_version, t: 'partner' }, SECRET, { algorithm: 'HS256', expiresIn: `${config.sessionHours}h` }), cookieOpts());
}
// approved marketers by default; an applicant may sign in only to see and complete the application
const requirePartner = (statuses = ['approved']) => async (req, _res, next) => {
  try {
    const token = req.cookies?.[COOKIE];
    if (!token) throw new HttpError(401, 'Please sign in');
    let c;
    try { c = jwt.verify(token, SECRET, { algorithms: ['HS256'] }); } catch { throw new HttpError(401, 'Your session has ended. Please sign in again.'); }
    if (c.t !== 'partner') throw new HttpError(401, 'Please sign in');
    const m = await db.one('SELECT * FROM marketers WHERE id = $1', [c.sub]);
    if (!m || m.token_version !== c.v || ['rejected', 'suspended'].includes(m.status)) throw new HttpError(401, 'Your session has ended. Please sign in again.');
    if (!statuses.includes(m.status)) throw new HttpError(403, 'Your account is not approved yet');
    req.marketer = m;
    next();
  } catch (e) { next(e); }
};
const anyMarketer = requirePartner(['approved', 'pending', 'info_requested']);
const approved = requirePartner();

/* ---------- application ---------- */
const APP_FIELDS = {
  name: { type: 'text', min: 2, max: 100, required: true }, email: { type: 'email', required: true },
  phone: { type: 'text', min: 7, max: 30, required: true }, whatsapp: { type: 'text', max: 30 },
  country: { type: 'text', min: 2, max: 60, required: true }, city: { type: 'text', min: 2, max: 60, required: true }, address: { type: 'long', max: 300 },
  experience: { type: 'long', min: 10, max: 3000, required: true }, skills: { type: 'list', maxItems: 20, itemMax: 60 },
  social: { type: 'list', maxItems: 8, itemMax: 200 }, portfolio: { type: 'text', max: 300 }, sales_experience: { type: 'long', max: 3000 },
  channels: { type: 'list', maxItems: 12, itemMax: 60 }, intro: { type: 'long', min: 20, max: 2000, required: true },
};
const webOk = (s) => !s || /^https?:\/\/[^\s<>"]+\.[^\s<>"]+$/i.test(s);
function checkApp(d) {
  const digits = d.phone.replace(/\D/g, '');
  if (digits.length < 7) throw bad('Check your mobile number', { phone: 'Include the country code, like +44 7700 900000' });
  if (!webOk(d.portfolio)) throw bad('Check your portfolio link', { portfolio: 'A full link starting with https://' });
  if (d.social.some((x) => !webOk(x))) throw bad('Check your social media links', { social: 'Full links starting with https://' });
  if (!d.skills.length) throw bad('Add at least one marketing skill', { skills: 'Required' });
  if (!d.channels.length) throw bad('Choose at least one marketing channel', { channels: 'Required' });
}

partnerRoutes.post('/register', async (req, res) => {
  const ip = clientIp(req);
  if (req.body?.website_url) return res.status(201).json({ ok: true }); // honeypot
  const s = await getSettings();
  if (!s.partners.open) throw new HttpError(409, 'We are not taking new marketers at the moment.');
  const d = clean(req.body, APP_FIELDS);
  checkApp(d);
  if (req.body?.terms !== true) throw bad('Please accept the programme terms', { terms: 'Required' });
  const password = String(req.body?.password || '');
  const rule = checkPasswordRules(password, d.email);
  if (rule) throw bad(rule, { password: rule });
  // counted only for complete forms, so fixing a mistake on the form never locks anyone out
  if (!registerLimit(ip)) throw new HttpError(429, 'Too many applications from this connection. Please try again later.');
  if (await db.one('SELECT id FROM marketers WHERE email = $1', [d.email])) throw new HttpError(409, 'An application with this email already exists. Sign in to see it.');
  const m = await insertNumbered(db, 'marketers', 'app_no', 'MKA', {
    name: d.name, email: d.email, phone: d.phone, whatsapp: d.whatsapp, country: d.country, city: d.city, address: d.address,
    experience: d.experience, skills: JSON.stringify(d.skills), social: JSON.stringify(d.social), portfolio: d.portfolio,
    sales_experience: d.sales_experience, channels: JSON.stringify(d.channels), intro: d.intro,
    password_hash: await hashPassword(password), terms_at: new Date(), signup_ip: ip,
  });
  const same = Number((await db.one("SELECT count(*)::int AS n FROM marketers WHERE signup_ip = $1 AND created_at > now() - interval '1 day'", [ip])).n);
  await activity(req, m.id, 'apply', `${m.app_no}: ${m.name} applied`);
  if (same >= 3) await activity(req, m.id, 'many_accounts', `${same} applications from the same connection in a day (latest ${m.app_no})`, true);
  await notifyTeam(`New marketer application ${m.app_no}: ${m.name}`, `${m.name} (${m.email}, ${m.country}) applied to the partner programme.`);
  sendMail({ to: m.email, subject: `We have your application ${m.app_no}`, text: `Hello ${m.name.split(' ')[0]},\n\nThank you for applying to the ${s.company.name} partner programme. Your application number is ${m.app_no}.\n\nWe review applications within a few working days and will email you. You can sign in at ${config.siteUrl}/partner to see its status.\n\n${s.company.name}\n` }).catch(() => null);
  res.status(201).json({ ok: true, appNo: m.app_no });
});

partnerRoutes.post('/login', async (req, res) => {
  const ip = clientIp(req);
  if (!loginLimit(ip)) throw new HttpError(429, 'Too many sign-in attempts. Wait 15 minutes and try again.');
  const email = String(req.body?.email || '').trim().toLowerCase().slice(0, 254);
  const password = String(req.body?.password || '').slice(0, 200);
  if (!email || !password) throw bad('Enter your email and password');
  const m = await db.one('SELECT * FROM marketers WHERE email = $1', [email]);
  if (m?.locked_until && new Date(m.locked_until) > new Date()) throw new HttpError(423, `Too many wrong passwords. Try again after ${LOCK_MINUTES} minutes.`);
  const ok = await bcrypt.compare(password, m?.password_hash || DUMMY_HASH);
  if (!m || !ok) {
    if (m) {
      const fails = m.failed_logins + 1;
      await db.query('UPDATE marketers SET failed_logins = $2, locked_until = $3 WHERE id = $1', [m.id, fails >= MAX_FAILS ? 0 : fails, fails >= MAX_FAILS ? new Date(Date.now() + LOCK_MINUTES * 60000) : null]);
      if (fails >= MAX_FAILS) await activity(req, m.id, 'locked', `${m.email} locked after ${MAX_FAILS} wrong passwords`, true);
    }
    throw new HttpError(401, 'Email or password is not correct');
  }
  if (m.status === 'rejected') throw new HttpError(403, 'Your application was not approved, so the marketer dashboard is not available.');
  if (m.status === 'suspended') throw new HttpError(403, 'Your marketer account is suspended. Contact us if you think this is a mistake.');
  await db.query('UPDATE marketers SET failed_logins = 0, locked_until = NULL, last_login_at = now() WHERE id = $1', [m.id]);
  signIn(res, m);
  await activity(req, m.id, 'login', `${m.email} signed in`);
  res.json({ marketer: publicMarketer(m) });
});
partnerRoutes.post('/logout', (_req, res) => { res.clearCookie(COOKIE, { ...cookieOpts(), maxAge: undefined }); res.json({ ok: true }); });

partnerRoutes.post('/forgot', async (req, res) => {
  if (!forgotLimit(clientIp(req))) throw new HttpError(429, 'Too many requests. Please try again later.');
  const email = String(req.body?.email || '').trim().toLowerCase().slice(0, 254);
  const m = email ? await db.one("SELECT * FROM marketers WHERE email = $1 AND status IN ('approved', 'pending', 'info_requested')", [email]) : null;
  if (m) {
    const token = randomBytes(32).toString('hex');
    await db.query("UPDATE marketers SET reset_hash = $2, reset_expires = now() + interval '1 hour' WHERE id = $1", [m.id, sha(token)]);
    const s = await getSettings();
    sendMail({ to: m.email, subject: 'Set a new password', text: `Hello ${m.name.split(' ')[0]},\n\nTo set a new password for your ${s.company.name} partner account, open this link within an hour:\n${config.siteUrl}/partner/reset?token=${token}\n\nIf you did not ask for this, ignore this email.\n` }).catch(() => null);
    await activity(req, m.id, 'reset_requested', `${m.email} asked for a password reset`);
  }
  res.json({ ok: true }); // the same answer whether or not the email is known
});
partnerRoutes.post('/reset', async (req, res) => {
  const token = String(req.body?.token || '');
  const m = /^[a-f0-9]{64}$/.test(token) ? await db.one('SELECT * FROM marketers WHERE reset_hash = $1 AND reset_expires > now()', [sha(token)]) : null;
  if (!m) throw bad('This link has expired. Ask for a new one.');
  const rule = checkPasswordRules(req.body?.password, m.email);
  if (rule) throw bad(rule, { password: rule });
  await db.query('UPDATE marketers SET password_hash = $2, token_version = token_version + 1, reset_hash = NULL, reset_expires = NULL, failed_logins = 0, locked_until = NULL, updated_at = now() WHERE id = $1', [m.id, await hashPassword(req.body.password)]);
  await activity(req, m.id, 'password_reset', `${m.email} set a new password`);
  res.json({ ok: true });
});

partnerRoutes.get('/me', anyMarketer, async (req, res) => {
  const unread = Number((await db.one('SELECT count(*)::int AS n FROM partner_notifications WHERE marketer_id = $1 AND read_at IS NULL', [req.marketer.id])).n);
  res.json({ marketer: publicMarketer(req.marketer), unread });
});
partnerRoutes.get('/terms', async (_req, res) => { const s = await getSettings(); res.json({ terms: s.partners.terms, open: s.partners.open }); });

// an applicant completes the application after "more information" was asked for
partnerRoutes.put('/application', anyMarketer, async (req, res) => {
  if (!['pending', 'info_requested'].includes(req.marketer.status)) throw bad('Your application has already been decided');
  const d = clean({ ...req.body, email: req.marketer.email }, APP_FIELDS);
  checkApp(d);
  const m = await db.one(`UPDATE marketers SET name = $2, phone = $3, whatsapp = $4, country = $5, city = $6, address = $7, experience = $8, skills = $9, social = $10,
    portfolio = $11, sales_experience = $12, channels = $13, intro = $14, status = 'pending', updated_at = now() WHERE id = $1 RETURNING *`,
  [req.marketer.id, d.name, d.phone, d.whatsapp, d.country, d.city, d.address, d.experience, JSON.stringify(d.skills), JSON.stringify(d.social), d.portfolio, d.sales_experience, JSON.stringify(d.channels), d.intro]);
  if (req.marketer.status === 'info_requested') await notifyTeam(`Marketer application ${m.app_no} updated`, `${m.name} added the information you asked for.`);
  await activity(req, m.id, 'application_updated', `${m.app_no} updated`);
  res.json({ marketer: publicMarketer(m) });
});

/* ---------- approved marketers ---------- */
const P = Router();
P.use(approved);

P.get('/dashboard', async (req, res) => {
  const me = req.marketer.id;
  const [leads, projects, recent, notes] = await Promise.all([
    db.rows('SELECT status, count(*)::int AS n FROM partner_leads WHERE marketer_id = $1 GROUP BY status', [me]),
    db.rows('SELECT status, count(*)::int AS n FROM partner_projects WHERE marketer_id = $1 GROUP BY status', [me]),
    db.rows('SELECT id, lead_no, client_name, company, status, updated_at FROM partner_leads WHERE marketer_id = $1 ORDER BY updated_at DESC LIMIT 6', [me]),
    db.rows('SELECT id, title, body, link, read_at, created_at FROM partner_notifications WHERE marketer_id = $1 ORDER BY created_at DESC LIMIT 6', [me]),
  ]);
  const L = Object.fromEntries(leads.map((r) => [r.status, r.n]));
  const Pj = Object.fromEntries(projects.map((r) => [r.status, r.n]));
  const sum = (o, ks) => ks.reduce((n, k) => n + (o[k] || 0), 0);
  res.json({
    leads: {
      total: leads.reduce((n, r) => n + r.n, 0), new: sum(L, ['new', 'under_review']), qualified: sum(L, ['qualified']),
      discussion: sum(L, ['contacted', 'meeting', 'proposal', 'negotiation']), won: sum(L, ['won']), rejected: sum(L, ['rejected', 'lost']),
    },
    projects: { active: sum(Pj, ['pending', 'approved', 'in_progress', 'on_hold']), completed: sum(Pj, ['completed']) },
    balances: await balances(me), recent, notifications: notes, referralLink: referralLink(req.marketer.code),
  });
});

const PROFILE_FIELDS = {
  phone: { type: 'text', min: 7, max: 30, required: true }, whatsapp: { type: 'text', max: 30 }, city: { type: 'text', max: 60 }, address: { type: 'long', max: 300 },
  social: { type: 'list', maxItems: 8, itemMax: 200 }, portfolio: { type: 'text', max: 300 }, payout_method: { type: 'text', max: 40 }, payout_details: { type: 'text', max: 200 },
};
P.put('/profile', async (req, res) => {
  const d = clean(req.body, PROFILE_FIELDS);
  if (!webOk(d.portfolio) || d.social.some((x) => !webOk(x))) throw bad('Links must start with https://');
  if (/\b(password|passcode|pin|cvv)\b/i.test(d.payout_details) || /\b\d{13,19}\b/.test(d.payout_details.replace(/[\s-]/g, ''))) {
    throw bad('Never put passwords or card numbers here', { payout_details: 'Only what we need to send money: e.g. your Wise or Payoneer email, or account name and IBAN' });
  }
  const s = await getSettings();
  if (d.payout_method && !s.partners.methods.includes(d.payout_method)) throw bad('Choose a payment method from the list', { payout_method: 'Not offered' });
  const m = await db.one('UPDATE marketers SET phone = $2, whatsapp = $3, city = $4, address = $5, social = $6, portfolio = $7, payout_method = $8, payout_details = $9, updated_at = now() WHERE id = $1 RETURNING *',
    [req.marketer.id, d.phone, d.whatsapp, d.city, d.address, JSON.stringify(d.social), d.portfolio, d.payout_method, d.payout_details]);
  await activity(req, m.id, 'profile', 'Updated profile');
  res.json({ marketer: publicMarketer(m) });
});
P.post('/password', async (req, res) => {
  if (!(await bcrypt.compare(String(req.body?.current || ''), req.marketer.password_hash))) throw bad('Current password is not correct', { current: 'Not correct' });
  const rule = checkPasswordRules(req.body?.next, req.marketer.email);
  if (rule) throw bad(rule, { next: rule });
  const m = await db.one('UPDATE marketers SET password_hash = $2, token_version = token_version + 1, updated_at = now() WHERE id = $1 RETURNING *', [req.marketer.id, await hashPassword(req.body.next)]);
  signIn(res, m);
  await activity(req, m.id, 'password', 'Changed password');
  res.json({ ok: true });
});

P.get('/services', async (req, res) => {
  const s = await getSettings();
  const rows = await db.rows('SELECT * FROM partner_services WHERE active ORDER BY sort, name');
  res.json({ services: rows.map((sv) => ({ id: sv.id, name: sv.name, description: sv.description, rate: effectiveRate(s, req.marketer, sv) })), methods: s.partners.methods, minPayout: s.partners.minPayout, protectDays: s.partners.protectDays });
});

/* leads */
const LEAD_FIELDS = {
  client_name: { type: 'text', min: 2, max: 120, required: true }, company: { type: 'text', max: 120 }, email: { type: 'email' }, phone: { type: 'text', max: 30 },
  whatsapp: { type: 'text', max: 30 }, country: { type: 'text', max: 60 }, service_id: { type: 'int', min: 1 }, budget: { type: 'text', max: 60 },
  description: { type: 'long', min: 10, max: 5000, required: true }, website: { type: 'text', max: 300 }, source: { type: 'text', max: 80 },
  expected_close: { type: 'date' }, notes: { type: 'long', max: 3000 },
};
const leadOut = (l) => ({
  id: l.id, lead_no: l.lead_no, client_name: l.client_name, company: l.company, email: l.email, phone: l.phone, whatsapp: l.whatsapp, country: l.country,
  service_id: l.service_id, service: l.service, budget: l.budget, description: l.description, website: l.website, source: l.source, expected_close: l.expected_close,
  notes: l.notes, status: l.status, status_label: LEAD_LABELS[l.status], meeting_at: l.meeting_at, under_check: Boolean(l.duplicate_of), client_id: l.client_id,
  salesperson: l.salesperson || '', created_at: l.created_at, updated_at: l.updated_at,
});

export async function createLead(req, marketer, d, { source = d.source, enquiryId = null } = {}) {
  const s = await getSettings();
  const keys = leadKeys(d);
  const own = leadKeys({ email: marketer.email, phone: marketer.phone });
  const ownWa = leadKeys({ phone: marketer.whatsapp });
  if ((keys.email_key && keys.email_key === own.email_key) || (keys.phone_key && [own.phone_key, ownWa.phone_key].includes(keys.phone_key))) {
    await activity(req, marketer.id, 'self_referral', `Tried to register themselves as a client (${d.client_name})`, true);
    throw bad('You cannot register yourself as a client.');
  }
  const dup = await findDuplicates(keys, { protectDays: s.partners.protectDays, excludeEnquiry: enquiryId });
  const mine = dup.leads.find((l) => l.marketer_id === marketer.id);
  if (mine) throw new HttpError(409, `You already registered this client as ${mine.lead_no}.`);
  const other = dup.leads[0];
  const reasons = [other && `matches ${other.lead_no} registered earlier`, dup.client && `already a client (${dup.client.company || dup.client.name})`, dup.enquiry && 'contacted us directly before'].filter(Boolean);
  const service = d.service_id ? await db.one('SELECT id FROM partner_services WHERE id = $1 AND active', [d.service_id]) : null;
  if (d.service_id && !service) throw bad('Choose a service from the list', { service_id: 'Not available' });
  const l = await db.tx(async (q) => {
    const row = await insertNumbered(q, 'partner_leads', 'lead_no', 'LD', {
      marketer_id: marketer.id, client_name: d.client_name, company: d.company, email: d.email, phone: d.phone, whatsapp: d.whatsapp, country: d.country,
      service_id: d.service_id || null, budget: d.budget, description: d.description, website: d.website, source: source || '', expected_close: d.expected_close,
      notes: d.notes, status: reasons.length ? 'under_review' : 'new', duplicate_of: other?.id || null, duplicate_note: reasons.join('; '), enquiry_id: enquiryId, ...keys,
    });
    await q.query('INSERT INTO partner_lead_events (lead_id, kind, to_status, body, marketer_id) VALUES ($1, $2, $3, $4, $5)',
      [row.id, 'created', row.status, reasons.length ? 'Registered. We already have a record of this client, so our team will check who it belongs to.' : 'Registered', marketer.id]);
    if (reasons.length) await q.query('INSERT INTO partner_lead_events (lead_id, kind, body, internal) VALUES ($1, $2, $3, TRUE)', [row.id, 'duplicate', `Possible duplicate: ${reasons.join('; ')}`]);
    return row;
  });
  if (reasons.length) await activity(req, marketer.id, 'duplicate_lead', `${l.lead_no} (${l.client_name}): ${reasons.join('; ')}`, true);
  else await activity(req, marketer.id, 'lead', `Registered ${l.lead_no} (${l.client_name})`);
  await notifyTeam(`New marketer lead ${l.lead_no}: ${l.client_name}${reasons.length ? ' (possible duplicate)' : ''}`, `${marketer.name} (${marketer.code}) registered ${l.client_name}${l.company ? `, ${l.company}` : ''}.${reasons.length ? `\nCheck: ${reasons.join('; ')}.` : ''}`);
  return l;
}

P.get('/leads', async (req, res) => {
  const { page: p, size, offset } = page(req.query);
  const args = [req.marketer.id]; let w = 'WHERE l.marketer_id = $1';
  if (req.query.status === 'open') w += ` AND l.status = ANY('{${OPEN_LEAD.join(',')}}')`;
  else if (LEAD_LABELS[req.query.status]) { args.push(req.query.status); w += ` AND l.status = $${args.length}`; }
  if (req.query.q) { args.push(`%${String(req.query.q).slice(0, 60)}%`); w += ` AND (l.client_name ILIKE $${args.length} OR l.company ILIKE $${args.length} OR l.lead_no ILIKE $${args.length})`; }
  const total = Number((await db.one(`SELECT count(*)::int AS n FROM partner_leads l ${w}`, args)).n);
  const rows = await db.rows(`SELECT l.*, s.name AS service, u.name AS salesperson FROM partner_leads l LEFT JOIN partner_services s ON s.id = l.service_id LEFT JOIN users u ON u.id = l.assigned_to
    ${w} ORDER BY l.created_at DESC LIMIT ${size} OFFSET ${offset}`, args);
  res.json({ rows: rows.map(leadOut), total, page: p, size });
});
P.post('/leads', async (req, res) => {
  if (!leadLimit(`m${req.marketer.id}`)) throw new HttpError(429, 'That is a lot of leads for one day. Please continue tomorrow, or contact us.');
  const d = clean(req.body, LEAD_FIELDS);
  if (!d.email && d.phone.replace(/\D/g, '').length < 7 && d.whatsapp.replace(/\D/g, '').length < 7) throw bad('Add the client\'s email or phone number', { email: 'Email or phone needed' });
  if (d.website && !/^(https?:\/\/)?[^\s<>"]+\.[a-z]{2,}/i.test(d.website)) throw bad('Check the client\'s website', { website: 'Like https://example.com' });
  const l = await createLead(req, req.marketer, d);
  res.status(201).json(leadOut(l));
});
async function myLead(req) {
  const l = await db.one(`SELECT l.*, s.name AS service, u.name AS salesperson FROM partner_leads l LEFT JOIN partner_services s ON s.id = l.service_id
    LEFT JOIN users u ON u.id = l.assigned_to WHERE l.id = $1 AND l.marketer_id = $2`, [id(req), req.marketer.id]);
  if (!l) throw notFound(); // another marketer's lead is "not found", never "forbidden"
  return l;
}
P.get('/leads/:id', async (req, res) => {
  const l = await myLead(req);
  const [events, files] = await Promise.all([
    db.rows(`SELECT e.id, e.kind, e.from_status, e.to_status, e.body, e.created_at, CASE WHEN e.marketer_id IS NOT NULL THEN 'You' ELSE 'Smart Stack team' END AS who
      FROM partner_lead_events e WHERE e.lead_id = $1 AND NOT e.internal ORDER BY e.created_at`, [l.id]),
    filesOf('lead', [l.id]),
  ]);
  res.json({ ...leadOut(l), events: events.map((e) => ({ ...e, from_label: LEAD_LABELS[e.from_status], to_label: LEAD_LABELS[e.to_status] })), files });
});
P.post('/leads/:id/notes', async (req, res) => {
  const l = await myLead(req);
  const { body } = clean(req.body, { body: { type: 'long', min: 2, max: 3000, required: true } });
  await db.query("INSERT INTO partner_lead_events (lead_id, kind, body, marketer_id) VALUES ($1, 'note', $2, $3)", [l.id, body, req.marketer.id]);
  await db.query('UPDATE partner_leads SET updated_at = now() WHERE id = $1', [l.id]);
  res.status(201).json({ ok: true });
});
P.post('/leads/:id/files', partnerUpload, async (req, res) => {
  const l = await myLead(req);
  const n = Number((await db.one("SELECT count(*)::int AS n FROM partner_files WHERE owner_kind = 'lead' AND owner_id = $1", [l.id])).n);
  if (n >= 10) throw bad('A lead can have up to 10 files');
  const f = await saveFile(req.file, 'lead', l.id, { marketerId: req.marketer.id });
  await db.query("INSERT INTO partner_lead_events (lead_id, kind, body, marketer_id) VALUES ($1, 'file', $2, $3)", [l.id, `Added ${f.name}`, req.marketer.id]);
  res.status(201).json(f);
});

P.get('/clients', async (req, res) => {
  res.json(await db.rows(`SELECT l.id AS lead_id, l.lead_no, l.client_name, l.company, l.country, s.name AS service, l.updated_at,
      (SELECT count(*)::int FROM partner_projects p WHERE p.lead_id = l.id) AS projects
    FROM partner_leads l LEFT JOIN partner_services s ON s.id = l.service_id WHERE l.marketer_id = $1 AND (l.client_id IS NOT NULL OR l.status = 'won') ORDER BY l.updated_at DESC`, [req.marketer.id]));
});

P.get('/projects', async (req, res) => {
  const rows = await db.rows(`SELECT p.id, p.project_no, p.title, p.status, p.progress, p.progress_note, p.start_date, p.due_date, p.contract_value, p.currency, p.rate_type, p.rate,
      c.company AS client_company, c.name AS client_name, s.name AS service, l.lead_no,
      coalesce((SELECT sum(amount) FROM partner_commissions k WHERE k.project_id = p.id AND k.status IN ('pending', 'approved', 'paid')), 0) AS commission
    FROM partner_projects p JOIN clients c ON c.id = p.client_id LEFT JOIN partner_services s ON s.id = p.service_id LEFT JOIN partner_leads l ON l.id = p.lead_id
    WHERE p.marketer_id = $1 ORDER BY p.created_at DESC`, [req.marketer.id]);
  res.json(rows.map((r) => ({ ...r, commission: Number(r.commission), full_commission: r.rate_type === 'fixed' ? Number(r.rate) : Math.round(Number(r.contract_value) * Number(r.rate)) / 100 })));
});

/* commission statement and payouts */
const statementRows = (me, q = {}) => {
  const args = [me]; let w = 'WHERE k.marketer_id = $1';
  if (['pending', 'approved', 'cancelled', 'paid'].includes(q.status)) { args.push(q.status); w += ` AND k.status = $${args.length}`; }
  return db.rows(`SELECT k.id, k.kind, k.amount, k.currency, k.base_amount, k.rate_type, k.rate, k.status, k.note, k.cancel_reason, k.created_at, k.approved_at,
      p.project_no, p.title AS project, po.payout_no FROM partner_commissions k LEFT JOIN partner_projects p ON p.id = k.project_id
      LEFT JOIN partner_payouts po ON po.id = k.payout_id ${w} ORDER BY k.created_at DESC LIMIT 1000`, args);
};
P.get('/commissions', async (req, res) => res.json({ rows: await statementRows(req.marketer.id, req.query), balances: await balances(req.marketer.id) }));
P.get('/commissions.csv', async (req, res) => {
  const rows = await statementRows(req.marketer.id, req.query);
  await activity(req, req.marketer.id, 'statement', 'Downloaded the commission statement');
  sendCsv(res, `commission-statement-${req.marketer.code}`, ['Date', 'Project', 'Type', 'Base amount', 'Rate', 'Commission', 'Currency', 'Status', 'Payout', 'Details'],
    rows.map((r) => [new Date(r.created_at).toISOString().slice(0, 10), r.project_no || '', r.kind, r.base_amount == null ? '' : Number(r.base_amount), r.rate == null ? '' : r.rate_type === 'percent' ? `${Number(r.rate)}%` : `fixed ${Number(r.rate)}`, Number(r.amount), r.currency, r.status, r.payout_no || '', r.cancel_reason || r.note]));
});

P.get('/payouts', async (req, res) => {
  const s = await getSettings();
  const rows = await db.rows(`SELECT id, payout_no, currency, amount, status, method, method_details, note, reject_reason, paid_on, paid_method, reference, proof_file, created_at, decided_at
    FROM partner_payouts WHERE marketer_id = $1 ORDER BY created_at DESC`, [req.marketer.id]);
  res.json({ rows, balances: await balances(req.marketer.id), minPayout: s.partners.minPayout, methods: s.partners.methods });
});
P.post('/payouts', async (req, res) => {
  const s = await getSettings();
  const d = clean(req.body, { currency: { type: 'enum', values: ['GBP', 'USD', 'EUR'], required: true }, method: { type: 'text', max: 40, required: true }, details: { type: 'text', max: 200 }, note: { type: 'long', max: 1000 } });
  if (!s.partners.methods.includes(d.method)) throw bad('Choose a payment method from the list', { method: 'Not offered' });
  if (/\b(password|passcode|pin|cvv)\b/i.test(d.details) || /\b\d{13,19}\b/.test(d.details.replace(/[\s-]/g, ''))) throw bad('Never put passwords or card numbers here', { details: 'Only your payment email, or account name and IBAN' });
  const po = await db.tx(async (q) => {
    const avail = (await q.query("SELECT id, amount FROM partner_commissions WHERE marketer_id = $1 AND currency = $2 AND status = 'approved' AND payout_id IS NULL FOR UPDATE", [req.marketer.id, d.currency])).rows;
    const total = Math.round(avail.reduce((n, r) => n + Number(r.amount) * 100, 0)) / 100;
    if (total <= 0) throw bad(`You have no approved ${d.currency} commission to withdraw yet`);
    if (total < s.partners.minPayout) throw bad(`The minimum payout is ${d.currency} ${s.partners.minPayout}. You have ${d.currency} ${total.toFixed(2)} approved.`);
    let row;
    try {
      row = await insertNumbered(q, 'partner_payouts', 'payout_no', 'PO', { marketer_id: req.marketer.id, currency: d.currency, amount: total, method: d.method, method_details: d.details, note: d.note });
    } catch (e) { if (e.code === '23505') throw new HttpError(409, `You already have an open ${d.currency} payout request`); throw e; }
    await q.query('UPDATE partner_commissions SET payout_id = $2, updated_at = now() WHERE id = ANY($1::int[])', [avail.map((r) => r.id), row.id]);
    return row;
  });
  await activity(req, req.marketer.id, 'payout_request', `${po.payout_no}: ${po.currency} ${Number(po.amount).toFixed(2)}`);
  await notifyTeam(`Payout request ${po.payout_no}: ${po.currency} ${Number(po.amount).toFixed(2)}`, `${req.marketer.name} (${req.marketer.code}) asked to be paid ${po.currency} ${Number(po.amount).toFixed(2)} by ${po.method}.`);
  res.status(201).json(po);
});

/* notifications */
P.get('/notifications', async (req, res) => res.json(await db.rows('SELECT id, title, body, link, read_at, created_at FROM partner_notifications WHERE marketer_id = $1 ORDER BY created_at DESC LIMIT 100', [req.marketer.id])));
P.post('/notifications/read', async (req, res) => { await db.query('UPDATE partner_notifications SET read_at = now() WHERE marketer_id = $1 AND read_at IS NULL', [req.marketer.id]); res.json({ ok: true }); });

/* support tickets */
P.get('/tickets', async (req, res) => res.json(await db.rows(`SELECT t.*, (SELECT count(*)::int FROM partner_ticket_messages m WHERE m.ticket_id = t.id) AS messages
  FROM partner_tickets t WHERE t.marketer_id = $1 ORDER BY t.updated_at DESC`, [req.marketer.id])));
P.post('/tickets', async (req, res) => {
  if (!ticketLimit(`m${req.marketer.id}`)) throw new HttpError(429, 'Too many tickets today. Please add to an open ticket instead.');
  const d = clean(req.body, { category: { type: 'enum', values: TICKET_CATEGORIES, required: true }, subject: { type: 'text', min: 4, max: 150, required: true }, body: { type: 'long', min: 10, max: 5000, required: true } });
  const t = await db.tx(async (q) => {
    const row = await insertNumbered(q, 'partner_tickets', 'ticket_no', 'TK', { marketer_id: req.marketer.id, category: d.category, subject: d.subject });
    await q.query('INSERT INTO partner_ticket_messages (ticket_id, marketer_id, body) VALUES ($1, $2, $3)', [row.id, req.marketer.id, d.body]);
    return row;
  });
  await notifyTeam(`Support ticket ${t.ticket_no}: ${t.subject}`, `${req.marketer.name} (${req.marketer.code}) opened a ${t.category} ticket:\n\n${d.body}`);
  res.status(201).json(t);
});
async function myTicket(req) {
  const t = await db.one('SELECT * FROM partner_tickets WHERE id = $1 AND marketer_id = $2', [id(req), req.marketer.id]);
  if (!t) throw notFound();
  return t;
}
P.get('/tickets/:id', async (req, res) => {
  const t = await myTicket(req);
  const messages = await db.rows("SELECT id, body, created_at, CASE WHEN marketer_id IS NOT NULL THEN 'You' ELSE 'Smart Stack team' END AS who, marketer_id IS NOT NULL AS mine FROM partner_ticket_messages WHERE ticket_id = $1 ORDER BY created_at", [t.id]);
  res.json({ ...t, messages });
});
P.post('/tickets/:id/reply', async (req, res) => {
  const t = await myTicket(req);
  if (t.status === 'closed') throw bad('This ticket is closed. Open a new one.');
  const { body } = clean(req.body, { body: { type: 'long', min: 2, max: 5000, required: true } });
  await db.query('INSERT INTO partner_ticket_messages (ticket_id, marketer_id, body) VALUES ($1, $2, $3)', [t.id, req.marketer.id, body]);
  await db.query("UPDATE partner_tickets SET status = 'open', updated_at = now() WHERE id = $1", [t.id]);
  await notifyTeam(`Reply on ${t.ticket_no}: ${t.subject}`, `${req.marketer.name} replied:\n\n${body}`);
  res.status(201).json({ ok: true });
});
P.post('/tickets/:id/close', async (req, res) => {
  const t = await myTicket(req);
  await db.query("UPDATE partner_tickets SET status = 'closed', updated_at = now() WHERE id = $1", [t.id]);
  res.json({ ok: true });
});

/* marketing resources */
P.get('/resources', async (_req, res) => {
  const rows = await db.rows('SELECT id, category, title, description, body, link, updated_at FROM partner_resources WHERE active ORDER BY sort, category, title');
  const files = await filesOf('resource', rows.map((r) => r.id));
  res.json({ categories: RESOURCE_CATEGORIES, rows: rows.map((r) => ({ ...r, files: files.filter((f) => f.owner_id === r.id) })) });
});

/* downloads: resource files, attachments of own leads, proof of own payouts */
P.get('/files/:id', async (req, res) => {
  const f = await db.one('SELECT * FROM partner_files WHERE id = $1', [id(req)]);
  if (!f) throw notFound();
  const me = req.marketer.id;
  const ok = f.owner_kind === 'resource' ? await db.one('SELECT 1 FROM partner_resources WHERE id = $1 AND active', [f.owner_id])
    : f.owner_kind === 'lead' ? await db.one('SELECT 1 FROM partner_leads WHERE id = $1 AND marketer_id = $2', [f.owner_id, me])
      : f.owner_kind === 'payout' ? await db.one('SELECT 1 FROM partner_payouts WHERE id = $1 AND marketer_id = $2', [f.owner_id, me]) : null;
  if (!ok) throw notFound();
  sendFile(res, f);
});

partnerRoutes.use(P);

/* ---------- website visitors who arrive through a marketer's link (?mk=CODE) ---------- */
export async function leadFromEnquiry(req, code, enquiry) {
  const m = await db.one("SELECT * FROM marketers WHERE lower(code) = lower($1) AND status = 'approved'", [String(code).slice(0, 20)]);
  if (!m) return null;
  try {
    return await createLead(req, m, {
      client_name: enquiry.name, company: '', email: enquiry.email, phone: enquiry.phone || '', whatsapp: '', country: '', service_id: null, budget: enquiry.budget || '',
      description: enquiry.message, website: '', expected_close: null, notes: `From the website contact form (${enquiry.service || 'general'}).`,
    }, { source: 'Referral link (website form)', enquiryId: enquiry.id }).then(async (l) => { await notify(m.id, `New lead from your link: ${l.client_name}`, `${l.lead_no} was created when they sent our contact form.`, `/leads/${l.id}`); return l; });
  } catch { return null; } // self-referral or already registered by the same marketer: the enquiry stays a normal enquiry
}
