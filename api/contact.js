/*
 * POST /api/contact: sends the website's proposal form to the company inbox.
 *
 * Runs as a Vercel Node function, and in local dev through the small plugin in
 * vite.config.js. It only uses plain Node req/res so both work the same way.
 *
 * Settings come from environment variables (never from the code).
 * Option A, Resend (used when RESEND_API_KEY is set; needs no mailbox password):
 *   RESEND_API_KEY  API key from resend.com
 *   RESEND_FROM     default "Smart Stack Website <onboarding@resend.dev>". Without a
 *                   verified domain, Resend only delivers to the Resend account's own
 *                   email, so sign up there with the CONTACT_TO address.
 * Option B, SMTP:
 *   SMTP_USER   mailbox that sends the email, e.g. info@smartstackdevelopers.com
 *   SMTP_PASS   that mailbox's password (set it in Vercel, never commit it)
 *   SMTP_HOST   default mail.privateemail.com (Namecheap Private Email)
 *   SMTP_PORT   default 465 (SSL)
 *   CONTACT_TO  where enquiries go; defaults to SMTP_USER
 */
import nodemailer from 'nodemailer';

const SERVICES = ['Website', 'AI agent', 'Mobile app', 'Software', 'SEO', 'Marketing', 'QA & Testing', 'Brand & Print', 'Other'];
const BUDGETS = ['', 'Under £15k', '£15k to £35k', '£35k to £75k', '£75k+'];
const CODES = ['UK +44', 'US +1', 'PK +92', 'AE +971', 'SA +966'];
const EMAIL_RE = /^[^\s@<>()",;:]+@[^\s@<>()",;:]+\.[a-z]{2,}$/i;

// Best-effort limit per server instance: 5 messages per IP in 10 minutes.
const WINDOW_MS = 10 * 60 * 1000;
const MAX_PER_WINDOW = 5;
const hits = new Map();

// The admin API on the VPS. Locally it is the API started with `npm run dev` in server/.
const ADMIN_API = (process.env.ADMIN_API_URL || (process.env.VERCEL ? 'https://srv2246269.hstgr.cloud:8443/api/v1' : 'http://127.0.0.1:4300/api/v1')).replace(/\/+$/, '');

// visit = where the visitor came from (utm tags, referral code, referring site); the API checks it
async function saveToAdmin(d, ip, visit = {}) {
  try {
    const r = await fetch(`${ADMIN_API}/public/enquiries`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Client-IP': ip || '' },
      body: JSON.stringify({ ...d, phone: `${d.cc} ${d.phone}`.trim(), visit }),
      signal: AbortSignal.timeout(5000),
    });
    if (!r.ok) console.error('[contact] admin API refused the enquiry:', r.status);
    return r.ok;
  } catch (err) {
    console.error('[contact] admin API not reached:', err?.name || '', err?.message || err);
    return false;
  }
}

function send(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

async function readBody(req) {
  if (req.body !== undefined) return typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body;
  let raw = '';
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 20000) throw new Error('too large');
  }
  return JSON.parse(raw || '{}');
}

const line = (v, max) => String(v ?? '').replace(/[\r\n\t]+/g, ' ').trim().slice(0, max);
const text = (v, max) => String(v ?? '').replace(/\r\n?/g, '\n').trim().slice(0, max);
const esc = (s) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

function limited(ip) {
  const now = Date.now();
  const list = (hits.get(ip) || []).filter((t) => now - t < WINDOW_MS);
  list.push(now);
  hits.set(ip, list);
  if (hits.size > 5000) hits.clear();
  return list.length > MAX_PER_WINDOW;
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return send(res, 405, { ok: false, error: 'Method not allowed' });
  }

  // Only accept posts from this site's own pages.
  const origin = req.headers.origin;
  if (origin) {
    let originHost = '';
    try { originHost = new URL(origin).host; } catch { /* bad origin */ }
    if (originHost !== req.headers['x-forwarded-host'] && originHost !== req.headers.host) {
      return send(res, 403, { ok: false, error: 'Forbidden' });
    }
  }

  let body;
  try { body = await readBody(req); } catch { return send(res, 400, { ok: false, error: 'Invalid request' }); }
  if (!body || typeof body !== 'object') return send(res, 400, { ok: false, error: 'Invalid request' });

  // Bots: a filled hidden field, or a form sent faster than a person can type.
  // Answer "ok" so they learn nothing, but send no email.
  if (line(body.website, 200) || Number(body.t) < 2500) return send(res, 200, { ok: true });

  const ip = line(String(req.headers['x-forwarded-for'] || '').split(',')[0] || req.headers['x-real-ip'] || req.socket?.remoteAddress, 60);
  if (limited(ip || 'unknown')) return send(res, 429, { ok: false, error: 'Too many messages. Please try again later or email us directly.' });

  const d = {
    name: line(body.name, 100),
    email: line(body.email, 200),
    cc: CODES.includes(body.cc) ? body.cc : '',
    phone: line(body.phone, 30),
    service: line(body.service, 40),
    budget: line(body.budget, 40),
    message: text(body.message, 5000),
    nda: body.nda === true,
    page: line(body.page, 200),
    whatsapp: body.whatsapp === true, // a separate, unticked box: agreeing to WhatsApp updates
  };

  const fields = {};
  if (d.name.length < 2) fields.name = true;
  if (!EMAIL_RE.test(d.email)) fields.email = true;
  if (!/^[0-9 ()+-]{6,30}$/.test(d.phone)) fields.phone = true;
  if (!SERVICES.includes(d.service)) fields.service = true;
  if (!BUDGETS.includes(d.budget)) d.budget = '';
  if (d.message.length < 5) fields.msg = true;
  if (Object.keys(fields).length) return send(res, 422, { ok: false, error: 'Please check the highlighted fields.', fields });

  // Save the enquiry in the admin (Enquiries section). If that works, the visitor sees
  // success even when the email below fails, because the team can still see it.
  const visit = body.visit && typeof body.visit === 'object' && !Array.isArray(body.visit)
    ? Object.fromEntries(['utm_source', 'utm_medium', 'utm_campaign', 'ref', 'mk', 'referrer', 'landing'].map((k) => [k, line(body.visit[k], 300)]))
    : {};
  const saved = await saveToAdmin(d, ip, visit);
  const fail = (status, body) => (saved ? send(res, 200, { ok: true }) : send(res, status, body));

  const { SMTP_USER, SMTP_PASS } = process.env;
  // A pasted key can carry spaces, quotes or a line break: strip them.
  const RESEND_API_KEY = String(process.env.RESEND_API_KEY || '').replace(/\s+/g, '').replace(/^["']+|["']+$/g, '');
  const host = process.env.SMTP_HOST || 'mail.privateemail.com';
  const port = Number(process.env.SMTP_PORT || 465);
  const to = process.env.CONTACT_TO || SMTP_USER || 'info@smartstackdevelopers.com';

  const rows = [
    ['Name', d.name],
    ['Email', d.email],
    ['Phone', `${d.cc} ${d.phone}`.trim()],
    ['Service', d.service],
    ['Budget', d.budget || 'Not given'],
    ['NDA requested', d.nda ? 'Yes' : 'No'],
    ['Sent from page', d.page || '/'],
  ];
  const subject = `New website enquiry: ${d.service} from ${d.name}`;
  const plain = `${rows.map(([k, v]) => `${k}: ${v}`).join('\n')}\n\nProject details:\n${d.message}\n`;
  const html = `<table cellpadding="6" style="border-collapse:collapse;font:14px/1.5 Arial,sans-serif">${rows
    .map(([k, v]) => `<tr><td style="color:#555;vertical-align:top"><b>${esc(k)}</b></td><td>${esc(v)}</td></tr>`)
    .join('')}</table><p style="font:14px/1.5 Arial,sans-serif;margin-top:16px"><b>Project details</b></p><p style="font:14px/1.6 Arial,sans-serif;white-space:pre-wrap">${esc(d.message)}</p>`;

  if (RESEND_API_KEY) {
    try {
      const r = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${RESEND_API_KEY}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          from: process.env.RESEND_FROM || 'Smart Stack Website <onboarding@resend.dev>',
          to: [to],
          reply_to: `${d.name.replace(/[<>"]/g, '')} <${d.email}>`,
          subject,
          text: plain,
          html,
        }),
        signal: AbortSignal.timeout(10000),
      });
      if (r.ok) return send(res, 200, { ok: true });
      const info = await r.json().catch(() => ({}));
      // Shape of the key only (never the key itself), to tell a bad paste from a revoked key.
      console.error('[contact] Resend refused:', r.status, info?.name || '', info?.message || '', `(key starts with re_: ${RESEND_API_KEY.startsWith('re_')}, length ${RESEND_API_KEY.length})`);
    } catch (err) {
      console.error('[contact] Resend request failed:', err?.name || '', err?.message || err);
    }
    return fail(502, { ok: false, error: 'We could not send your message. Please try again or email us directly.' });
  }

  if (!SMTP_USER || !SMTP_PASS) {
    // Local dev without a mailbox: show the email in the terminal instead.
    if (!process.env.VERCEL) {
      console.log(`\n[contact] SMTP not set, email not sent. It would be:\nSubject: ${subject}\n${plain}`);
      return send(res, 200, { ok: true, preview: true });
    }
    console.error('[contact] SMTP_USER or SMTP_PASS is missing in the Vercel environment');
    return fail(503, { ok: false, error: 'Our form is offline right now. Please email us directly.' });
  }

  try {
    const transport = nodemailer.createTransport({ host, port, secure: port === 465, auth: { user: SMTP_USER, pass: SMTP_PASS } });
    await transport.sendMail({
      from: { name: 'Smart Stack Website', address: SMTP_USER },
      to,
      replyTo: { name: d.name, address: d.email },
      subject,
      text: plain,
      html,
    });
    return send(res, 200, { ok: true });
  } catch (err) {
    console.error('[contact] sending failed:', err?.code || '', err?.message || err);
    return fail(502, { ok: false, error: 'We could not send your message. Please try again or email us directly.' });
  }
}
