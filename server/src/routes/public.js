/* What the website reads (published content only) and the two public forms. */
import express, { Router } from 'express';
import { join } from 'node:path';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { db } from '../db.js';
import { audit } from '../audit.js';
import { jobCard, jobFull, postCard, postFull, projectCard, projectFull } from '../content.js';
import { cvUpload, IMAGE_DIR, saveCv } from '../uploads.js';
import { clean, clientIp, HttpError, limiter, notFound } from '../util.js';
import { getSettings, publicSite } from './settings.js';
import { config } from '../config.js';
import { linkSig, sendMail } from '../mailer.js';
import { enrollWelcome } from '../campaigns.js';
import { leadSource } from '../leads.js';
import { waOptIn } from '../whatsapp.js';
import { sendAck } from '../automation.js';
import { suitePublic } from './suite.js';
import { leadFromEnquiry } from './partner.js';

export const publicRoutes = Router();

// short shared caching: fast for visitors, and edits still show within a minute
const cache = (res, s = 60) => res.set('Cache-Control', `public, max-age=${s}, stale-while-revalidate=300`);

publicRoutes.get('/posts', async (_req, res) => {
  const rows = await db.rows("SELECT * FROM posts WHERE status = 'published' ORDER BY featured DESC, published_at DESC NULLS LAST, id DESC");
  cache(res);
  res.json(rows.map(postCard));
});
publicRoutes.get('/posts/:slug', async (req, res) => {
  const p = await db.one("SELECT * FROM posts WHERE slug = $1 AND status = 'published'", [req.params.slug]);
  if (!p) throw notFound('Guide not found');
  cache(res);
  res.json(postFull(p));
});

publicRoutes.get('/projects', async (_req, res) => {
  const rows = await db.rows("SELECT * FROM projects WHERE status = 'published' ORDER BY sort ASC, id ASC");
  cache(res);
  res.json(rows.map(projectCard));
});
publicRoutes.get('/projects/:slug', async (req, res) => {
  const p = await db.one("SELECT * FROM projects WHERE slug = $1 AND status = 'published'", [req.params.slug]);
  if (!p) throw notFound('Project not found');
  cache(res);
  res.json(projectFull(p));
});

const OPEN_JOBS = "status = 'open' AND (closes_at IS NULL OR closes_at >= CURRENT_DATE)";
publicRoutes.get('/jobs', async (_req, res) => {
  const rows = await db.rows(`SELECT * FROM jobs WHERE ${OPEN_JOBS} ORDER BY published_at DESC NULLS LAST, id DESC`);
  cache(res);
  res.json(rows.map(jobCard));
});
publicRoutes.get('/jobs/:slug', async (req, res) => {
  const j = await db.one(`SELECT * FROM jobs WHERE slug = $1 AND ${OPEN_JOBS}`, [req.params.slug]);
  if (!j) throw notFound('This job is closed or does not exist');
  cache(res);
  res.json(jobFull(j));
});

publicRoutes.get('/settings', async (_req, res) => {
  const s = await getSettings();
  cache(res, 120);
  res.json({ company: s.company, careers: { open: s.careers.open, intro: s.careers.intro }, site: publicSite(s) });
});

// /verify/google/:file and /verify/bing (Search Console and Bing Webmaster Tools ownership checks)
publicRoutes.use(suitePublic);

// Privacy, Cookie and Security policy texts edited in the admin (empty = the site's default)
publicRoutes.get('/legal', async (_req, res) => {
  const s = await getSettings();
  cache(res, 300);
  res.json(s.legal);
});

/* ---------- forms ---------- */
const formLimit = limiter(6, 10 * 60 * 1000);
// a looser cap on the connecting address itself, which for enquiries is Vercel's server
const senderLimit = limiter(120, 10 * 60 * 1000);

// Enquiries arrive from the website's contact function (which also emails them)
publicRoutes.post('/enquiries', async (req, res) => {
  // the visitor's address as passed on by the website's contact function (only used for limits)
  const ip = String(req.get('x-client-ip') || clientIp(req)).slice(0, 64);
  if (!formLimit(`e:${ip}`) || !senderLimit(clientIp(req))) throw new HttpError(429, 'Too many messages. Please try again in a few minutes.');
  if (req.body?.website) return res.json({ ok: true }); // honeypot
  const d = clean(req.body, {
    name: { type: 'text', max: 100, required: true, min: 2 },
    email: { type: 'email', required: true },
    phone: { type: 'text', max: 40 },
    service: { type: 'text', max: 60 },
    budget: { type: 'text', max: 40 },
    message: { type: 'long', max: 5000, required: true, min: 5 },
    nda: { type: 'bool' },
    page: { type: 'text', max: 200 },
    whatsapp: { type: 'bool' },
  });
  const src = await leadSource(req.body);
  const r = await db.one(
    'INSERT INTO enquiries (name, email, phone, service, budget, message, nda, page, ip, source, utm, referred_by) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING id',
    [d.name, d.email, d.phone, d.service, d.budget, d.message, d.nda, d.page, ip, src.source, JSON.stringify(src.utm), src.referredBy],
  );
  // a separate box on the form: agreeing to WhatsApp updates (never implied by sending an enquiry)
  if (d.whatsapp) await waOptIn({ phone: d.phone, name: d.name, email: d.email, consent: 'Ticked "send me updates on WhatsApp" on the website contact form' }).catch(() => null);
  // a thank-you to the sender (Settings → Automatic emails); never holds up the answer
  sendAck({ name: d.name, email: d.email }).catch(() => null);
  // arrived through a commission-based marketer's link: the marketer gets the lead too
  if (src.utm.mk) await leadFromEnquiry(req, src.utm.mk, { id: r.id, ...d }).catch(() => null);
  res.status(201).json({ ok: true, id: r.id });
});

// Job applications with an optional CV
publicRoutes.post('/applications', (req, res, next) => cvUpload(req, res, (err) => {
  if (err) return next(new HttpError(422, err.code === 'LIMIT_FILE_SIZE' ? 'Your CV must be under 4 MB' : 'Upload failed', { cv: 'Upload failed' }));
  next();
}), async (req, res) => {
  const ip = clientIp(req);
  if (!formLimit(`a:${ip}`)) throw new HttpError(429, 'Too many applications. Please try again later.');
  if (req.body?.website) return res.json({ ok: true });
  if (Number(req.body?.t) > 0 && Number(req.body.t) < 3000) return res.json({ ok: true }); // filled in too fast for a person
  const s = await getSettings();
  if (!s.careers.open) throw new HttpError(409, 'We are not taking applications right now.');

  const d = clean(req.body, {
    job: { type: 'text', max: 90 },
    name: { type: 'text', max: 100, required: true, min: 2 },
    email: { type: 'email', required: true },
    phone: { type: 'text', max: 40 },
    location: { type: 'text', max: 100 },
    linkedin: { type: 'url' },
    portfolio: { type: 'url' },
    cover_letter: { type: 'long', max: 6000 },
  });
  let job = null;
  if (d.job) {
    job = await db.one(`SELECT id, title FROM jobs WHERE slug = $1 AND ${OPEN_JOBS}`, [d.job]);
    if (!job) throw new HttpError(409, 'This job has closed. You can still send a general application.');
  }
  if (!req.file && !d.cover_letter) throw new HttpError(422, 'Add your CV or a short note about you', { cv: 'Add a CV or a note' });
  const cv = await saveCv(req.file);
  const r = await db.one(
    `INSERT INTO applications (job_id, job_title, name, email, phone, location, linkedin, portfolio, cover_letter, cv_file, cv_name, ip)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING id`,
    [job?.id || null, job?.title || 'General application', d.name, d.email, d.phone, d.location, d.linkedin, d.portfolio, d.cover_letter, cv?.file || null, cv?.name || null, ip],
  );
  await audit({ ip: req.ip }, 'create', 'application', r.id, `${d.name} applied for ${job?.title || 'a general role'}`);
  res.status(201).json({ ok: true });
  // alert for HR when email sending is set up (never delays or fails the application)
  if (s.careers.notifyEmail) {
    sendMail({
      to: s.careers.notifyEmail,
      subject: `New application: ${job?.title || 'General application'} from ${d.name}`,
      text: `${d.name} (${d.email}) applied for ${job?.title || 'a general role'}${d.location ? `, based in ${d.location}` : ''}.\n${cv ? 'A CV is attached in the admin.' : 'No CV, only a note.'}\n\nOpen it: ${config.siteUrl}/admin/applications\n`,
    }).catch((e) => { if (e.status !== 409) console.error('[applications] alert email failed:', e.message); });
  }
});

/* ---------- unsubscribe from marketing email ---------- */
// The link opens a page with a button (so mail scanners that open links do not unsubscribe
// anyone); the button, and mail apps' one-click unsubscribe, send a POST.
const unsubPage = (title, text, button) => `<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${title} | Smart Stack Developers</title></head>
<body style="margin:0;background:#05193b;font:16px/1.6 Arial,Helvetica,sans-serif;color:#1d2b3f;display:flex;min-height:100vh;align-items:center;justify-content:center;padding:16px;box-sizing:border-box">
<main style="background:#fff;border-radius:14px;max-width:440px;width:100%;padding:32px;box-sizing:border-box"><p style="margin:0 0 6px;font-weight:700;color:#0a76db">Smart Stack Developers</p><h1 style="margin:0 0 10px;font-size:22px">${title}</h1><p style="margin:0">${text}</p>
${button ? `<form method="post" style="margin-top:22px"><button type="submit" style="background:#0a76db;color:#fff;border:0;border-radius:8px;padding:12px 20px;font-size:15px;font-weight:700;cursor:pointer">${button === true ? 'Unsubscribe' : button}</button></form>` : ''}</main></body></html>`;
const unsubHeaders = (res) => res.set({ 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'" });
publicRoutes.get('/unsubscribe/:token', async (req, res) => {
  unsubHeaders(res);
  const c = /^[a-f0-9]{32}$/.test(req.params.token) ? await db.one('SELECT status FROM contacts WHERE unsub_token = $1', [req.params.token]) : null;
  if (!c) return res.status(404).send(unsubPage('Link not found', 'This unsubscribe link is not valid. Email info@smartstackdevelopers.com and we will remove you by hand.'));
  if (c.status === 'unsubscribed') return res.send(unsubPage('You are unsubscribed', 'You will not get any more marketing emails from us.'));
  res.send(unsubPage('Unsubscribe?', 'Press the button and we will stop sending you marketing emails.', true));
});
publicRoutes.post('/unsubscribe/:token', express.urlencoded({ extended: false, limit: '2kb' }), async (req, res) => {
  unsubHeaders(res);
  const c = /^[a-f0-9]{32}$/.test(req.params.token)
    ? await db.one("UPDATE contacts SET status = 'unsubscribed', unsubscribed_at = coalesce(unsubscribed_at, now()), updated_at = now() WHERE unsub_token = $1 RETURNING id, email", [req.params.token])
    : null;
  if (!c) return res.status(404).send(unsubPage('Link not found', 'This unsubscribe link is not valid. Email info@smartstackdevelopers.com and we will remove you by hand.'));
  await audit({ ip: req.ip }, 'update', 'contact', c.id, `${c.email} unsubscribed`);
  res.send(unsubPage('You are unsubscribed', 'Done. You will not get any more marketing emails from us.'));
});

/* ---------- link clicks in campaign emails ---------- */
// Counts the click, then sends the reader on. Only links that were really in the email work:
// each carries a signature, so this can never be used to redirect people elsewhere.
publicRoutes.get('/c/:token', async (req, res) => {
  const url = String(req.query.u || '');
  const sig = String(req.query.s || '');
  const okUrl = /^https?:\/\/[^\s]+$/i.test(url) && url.length <= 2000;
  const expected = okUrl && /^[a-f0-9]{24}$/.test(req.params.token) ? linkSig(req.params.token, url) : '';
  if (!expected || sig.length !== expected.length || !timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) {
    unsubHeaders(res);
    return res.status(400).send(unsubPage('Link not valid', 'This link looks damaged. Please visit smartstack-developers.vercel.app instead.'));
  }
  try {
    const s = await db.one('UPDATE campaign_sends SET clicks = clicks + 1, clicked_at = coalesce(clicked_at, now()) WHERE token = $1 RETURNING id, contact_id', [req.params.token]);
    if (s) {
      await db.query('INSERT INTO email_clicks (send_id, url) VALUES ($1, $2)', [s.id, url.slice(0, 2000)]);
      if (s.contact_id) await db.query('UPDATE contacts SET last_clicked_at = now() WHERE id = $1', [s.contact_id]);
    }
  } catch (e) { console.error('[clicks]', e.message); } // never stand between the reader and the page
  // links to our own site say they came from an email, so an enquiry after the click shows "Email"
  let to = url;
  try {
    const u = new URL(url);
    if (u.hostname === new URL(config.siteUrl).hostname && !u.searchParams.has('utm_source')) {
      u.searchParams.set('utm_source', 'email'); u.searchParams.set('utm_medium', 'email');
      to = u.toString();
    }
  } catch { /* keep the link as it was */ }
  res.set('Cache-Control', 'no-store').redirect(302, to);
});

/* ---------- newsletter sign-up from the website (double opt-in) ---------- */
// The person gets an email with a confirm link; only after confirming do they receive anything else.
const signupLimit = limiter(5, 60 * 60 * 1000);
const SIGNUPS_PER_DAY = 40; // protects the daily sending quota from abuse
const confirmUrl = (t) => `${config.siteUrl}/api/v1/public/subscribe/confirm/${t}`;
publicRoutes.post('/subscribe', async (req, res) => {
  const ip = clientIp(req);
  if (!signupLimit(`s:${ip}`) || !senderLimit(ip)) throw new HttpError(429, 'Too many sign-ups from here. Please try again later.');
  if (req.body?.website) return res.json({ ok: true }); // honeypot
  const d = clean(req.body, { email: { type: 'email', required: true }, name: { type: 'text', max: 100 }, page: { type: 'text', max: 200 } });
  await requestSubscription({ ...d, ip });
  res.json({ ok: true }); // same answer whatever happened, so the form never reveals who is on the list
});

/* Asks someone to confirm they want the newsletter (also used by other forms with an
   unticked "send me updates" box). Throws 429 when today's confirm emails are used up. */
export async function requestSubscription({ email, name = '', page: from = '', ip = '' }) {
  const d = { email, name, page: from };
  const old = await db.one('SELECT id, status FROM contacts WHERE email = $1', [d.email]);
  if (old && ['subscribed', 'bounced'].includes(old.status)) {
    // already on the list: just make sure they get the newsletter
    if (old.status === 'subscribed') await db.query("UPDATE contacts SET tags = CASE WHEN tags ? 'newsletter' THEN tags ELSE tags || '[\"newsletter\"]' END WHERE id = $1", [old.id]);
    return;
  }
  const sentToday = Number((await db.one("SELECT count(*)::int AS n FROM contacts WHERE confirm_sent_at >= date_trunc('day', now())")).n);
  if (sentToday >= SIGNUPS_PER_DAY) throw new HttpError(429, 'Sign-ups are busy today. Please try again tomorrow.');
  const t = randomBytes(16).toString('hex');
  const c = old
    ? await db.one('UPDATE contacts SET confirm_token = $2, confirm_sent_at = now(), name = CASE WHEN name = \'\' THEN $3 ELSE name END, updated_at = now() WHERE id = $1 RETURNING *', [old.id, t, d.name])
    : await db.one("INSERT INTO contacts (email, name, tags, source, status, unsub_token, confirm_token, confirm_sent_at) VALUES ($1, $2, '[\"newsletter\"]', $3, 'pending', $4, $5, now()) RETURNING *",
      [d.email, d.name, `Website sign-up${d.page ? ` (${d.page})` : ''}`.slice(0, 80), randomBytes(16).toString('hex'), t]);
  try {
    await sendMail({
      to: c.email,
      subject: 'Please confirm your subscription',
      text: `Hello${c.name ? ` ${c.name.split(/\s+/)[0]}` : ''},\n\nSomeone (hopefully you) asked to get updates from Smart Stack Developers: new guides on websites, software and AI automation, about once or twice a month.\n\nTo confirm, open this link:\n${confirmUrl(t)}\n\nIf this was not you, ignore this email and nothing will happen.\n\nSmart Stack Developers\n`,
    });
  } catch (e) {
    // the sign-up is kept as pending; it can be confirmed once email sending works
    if (e.status !== 409) console.error('[subscribe] confirm email failed:', e.message);
  }
  await audit({ ip }, 'create', 'contact', c.id, `${c.email} signed up for the newsletter (waiting for confirmation)`);
}
publicRoutes.get('/subscribe/confirm/:token', async (req, res) => {
  unsubHeaders(res);
  const c = /^[a-f0-9]{32}$/.test(req.params.token) ? await db.one('SELECT id FROM contacts WHERE confirm_token = $1', [req.params.token]) : null;
  if (!c) return res.status(404).send(unsubPage('Link not found', 'This link was already used or has expired. You can sign up again on our website.'));
  res.send(unsubPage('Confirm your subscription', 'Press the button to start getting our updates. You can unsubscribe from any email in one click.', 'Yes, subscribe me'));
});
publicRoutes.post('/subscribe/confirm/:token', express.urlencoded({ extended: false, limit: '2kb' }), async (req, res) => {
  unsubHeaders(res);
  const c = /^[a-f0-9]{32}$/.test(req.params.token)
    ? await db.one(`UPDATE contacts SET status = 'subscribed', consent_at = now(), confirm_token = NULL, unsubscribed_at = NULL,
        tags = CASE WHEN tags ? 'newsletter' THEN tags ELSE tags || '["newsletter"]' END, updated_at = now()
        WHERE confirm_token = $1 RETURNING id, email`, [req.params.token])
    : null;
  if (!c) return res.status(404).send(unsubPage('Link not found', 'This link was already used or has expired. You can sign up again on our website.'));
  await audit({ ip: req.ip }, 'update', 'contact', c.id, `${c.email} confirmed the newsletter sign-up`);
  await enrollWelcome(c.id).catch((e) => console.error('[welcome]', e.message));
  res.send(unsubPage('You are subscribed', 'Thank you. You will get our next update. Every email has a one-click unsubscribe link.'));
});

/* ---------- uploaded images ---------- */
export const mediaRoutes = Router();
mediaRoutes.get('/:file', (req, res, next) => {
  const f = req.params.file;
  if (!/^[a-z0-9]+-[a-f0-9]{12}\.(webp|jpg)$/.test(f)) return next(notFound());
  res.set('Cache-Control', 'public, max-age=31536000, immutable');
  res.set('Content-Security-Policy', "default-src 'none'");
  res.sendFile(join(IMAGE_DIR, f), (err) => err && next(notFound()));
});
