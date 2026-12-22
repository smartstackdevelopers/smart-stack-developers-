/* Sending email: the mail settings (SMTP, e.g. Gmail with an app password), the stored
   password (encrypted), personalised messages and the unsubscribe footer. */
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import nodemailer from 'nodemailer';
import { config } from './config.js';
import { db } from './db.js';

export const MAIL_DEFAULTS = {
  host: 'smtp.gmail.com', port: 465, user: '', fromName: 'Smart Stack Developers', fromEmail: '', replyTo: '',
  // Gmail allows about 500 a day; staying well under protects the account
  dailyLimit: 80, gapSeconds: 45,
  footer: 'Smart Stack Developers Ltd, 86-90 Paul Street, London EC2A 4NE, United Kingdom',
};

/* ---------- the stored app password ---------- */
const key = () => createHash('sha256').update(`mail:${config.dataKey}`).digest();
export function encrypt(text) {
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', key(), iv);
  const enc = Buffer.concat([c.update(String(text), 'utf8'), c.final()]);
  return [iv, c.getAuthTag(), enc].map((b) => b.toString('base64')).join('.');
}
export function decrypt(blob) {
  try {
    const [iv, tag, enc] = String(blob).split('.').map((s) => Buffer.from(s, 'base64'));
    const d = createDecipheriv('aes-256-gcm', key(), iv);
    d.setAuthTag(tag);
    return Buffer.concat([d.update(enc), d.final()]).toString('utf8');
  } catch { return ''; }
}

export async function getMailSettings() {
  const rows = await db.rows("SELECT key, value FROM settings WHERE key IN ('mail', 'mail_secret')");
  const m = { ...MAIL_DEFAULTS, ...(rows.find((r) => r.key === 'mail')?.value || {}) };
  const secret = rows.find((r) => r.key === 'mail_secret')?.value?.password;
  const password = secret ? decrypt(secret) : '';
  return { ...m, password, ready: Boolean(m.host && m.user && password) };
}
// what the admin screen may see: never the password itself
export const publicMailSettings = ({ password, ...m }) => ({ ...m, hasPassword: Boolean(password) });

export async function saveMailPassword(password) {
  if (!password) await db.query("DELETE FROM settings WHERE key = 'mail_secret'");
  else await db.query("INSERT INTO settings (key, value) VALUES ('mail_secret', $1) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value", [JSON.stringify({ password: encrypt(password) })]);
}

/* ---------- sending ---------- */
export const outbox = []; // messages "sent" when MAIL_TRANSPORT=json (tests, local trials)
let cached = { sig: '', transport: null };
function transportFor(m) {
  if (config.mailTransport === 'json') return { sendMail: async (msg) => { outbox.push(msg); if (!process.env.NODE_TEST_CONTEXT) console.log(`[mail:json] to=${msg.to?.address || msg.to} subject=${JSON.stringify(msg.subject)}`); return { messageId: `test-${outbox.length}` }; } };
  const sig = `${m.host}|${m.port}|${m.user}|${m.password}`;
  if (cached.sig !== sig) {
    cached = { sig, transport: nodemailer.createTransport({ host: m.host, port: Number(m.port), secure: Number(m.port) === 465, auth: { user: m.user, pass: m.password }, pool: true, maxConnections: 1 }) };
  }
  return cached.transport;
}
export async function sendMail(msg, m) {
  const s = m || await getMailSettings();
  if (!s.ready) throw Object.assign(new Error('Email sending is not set up yet (Settings → Email sending)'), { status: 409 });
  const from = { name: s.fromName || 'Smart Stack Developers', address: s.fromEmail || s.user };
  return transportFor(s).sendMail({ from, ...(s.replyTo ? { replyTo: s.replyTo } : {}), ...msg });
}
export async function verifyMail(m) {
  if (config.mailTransport === 'json') return true;
  return transportFor(m).verify();
}

/* ---------- personalising ---------- */
// {{first_name}}, {{name}}, {{company}}, {{email}}, {{website}}; {{first_name|there}} gives a fallback
export function fill(text, c = {}) {
  const v = { name: c.name || '', first_name: String(c.name || '').trim().split(/\s+/)[0] || '', company: c.company || '', email: c.email || '', website: c.website || '' };
  return String(text || '').replace(/\{\{\s*([a-z_]+)\s*(?:\|([^}]*))?\}\}/gi, (all, k, fb) => {
    const key = k.toLowerCase();
    if (!(key in v)) return all;
    return v[key] || (fb !== undefined ? fb.trim() : '');
  });
}
const esc = (s) => String(s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const linkify = (s) => esc(s).replace(/https?:\/\/[^\s<]+[^\s<.,;:!?)]/g, (u) => `<a href="${u}">${u}</a>`);

export const unsubscribeUrl = (token) => `${config.siteUrl}/api/v1/public/unsubscribe/${token}`;

/* One personalised email for one contact: plain text plus a simple HTML copy (plain-looking
   mail lands in the inbox more often than designed newsletters), with the legal footer. */
export function buildEmail({ subject, body }, contact, m) {
  const text = fill(body, contact).replace(/\r\n/g, '\n').trim();
  const unsub = unsubscribeUrl(contact.unsub_token || 'preview');
  const footer = `${m.footer || MAIL_DEFAULTS.footer}\nYou received this because we thought it relevant to your business. Unsubscribe: ${unsub}`;
  const html = `<div style="font:15px/1.6 Arial,Helvetica,sans-serif;color:#1d2b3f;max-width:620px">${text.split(/\n{2,}/).map((p) => `<p style="margin:0 0 14px">${linkify(p).replace(/\n/g, '<br>')}</p>`).join('')}`
    + `<p style="margin:28px 0 0;font-size:12px;line-height:1.5;color:#7a8798">${esc(m.footer || MAIL_DEFAULTS.footer)}<br>You received this because we thought it relevant to your business. <a href="${unsub}" style="color:#7a8798">Unsubscribe</a></p></div>`;
  return {
    to: contact.name ? { name: contact.name.replace(/[<>"]/g, ''), address: contact.email } : contact.email,
    subject: fill(subject, contact).replace(/\s+/g, ' ').trim(),
    text: `${text}\n\n--\n${footer}\n`,
    html,
    headers: { 'List-Unsubscribe': `<${unsub}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' },
  };
}
