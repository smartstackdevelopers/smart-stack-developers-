/* Commission-based marketers: the rules shared by the marketer portal and the admin.
   - numbers like LD-2026-0007 come from the row id, so two requests can never get the same one
   - duplicate leads are found by email, phone, web domain and company name
   - commission is created only when a client payment is verified, once per payment, in
     proportion to the money received, and never more than the full commission of the project */
import { createReadStream, existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { randomBytes } from 'node:crypto';
import multer from 'multer';
import { db } from './db.js';
import { config } from './config.js';
import { sendMail } from './mailer.js';
import { getSettings } from './routes/settings.js';
import { bad, clientIp, HttpError, notFound } from './util.js';

export const LEAD_STATUSES = ['new', 'under_review', 'contacted', 'qualified', 'meeting', 'proposal', 'negotiation', 'won', 'lost', 'rejected'];
export const LEAD_LABELS = { new: 'New', under_review: 'Under review', contacted: 'Contacted', qualified: 'Qualified', meeting: 'Meeting scheduled', proposal: 'Proposal sent', negotiation: 'Negotiation', won: 'Won', lost: 'Lost', rejected: 'Rejected' };
export const OPEN_LEAD = ['new', 'under_review', 'contacted', 'qualified', 'meeting', 'proposal', 'negotiation'];
export const PROJECT_STATUSES = ['pending', 'approved', 'in_progress', 'on_hold', 'completed', 'cancelled'];
export const CURRENCIES = ['GBP', 'USD', 'EUR'];
export const TICKET_CATEGORIES = ['Account', 'Leads', 'Commission', 'Payouts', 'Marketing materials', 'Technical problem', 'Other'];
export const RESOURCE_CATEGORIES = ['Company introduction', 'Service descriptions', 'Portfolio', 'Case studies', 'Brochure', 'Social media creatives', 'Promotional banners', 'Email templates', 'WhatsApp templates', 'Sales presentation', 'FAQ'];

export const cents = (v) => Math.round(Number(v || 0) * 100);
export const money = (c) => Math.round(c) / 100;
const year = () => new Date().getFullYear();

/* insert, then give the row its number from its id (unique without retries) */
export async function insertNumbered(q, table, col, prefix, data) {
  const keys = Object.keys(data);
  const row = (await q.query(
    `INSERT INTO ${table} (${col}, ${keys.join(', ')}) VALUES ($1, ${keys.map((_, i) => `$${i + 2}`).join(', ')}) RETURNING id`,
    [`tmp-${randomBytes(8).toString('hex')}`, ...keys.map((k) => data[k])],
  )).rows[0];
  return (await q.query(`UPDATE ${table} SET ${col} = $2 WHERE id = $1 RETURNING *`, [row.id, `${prefix}-${year()}-${String(row.id).padStart(4, '0')}`])).rows[0];
}

/* ---------- duplicate detection ---------- */
const FREE_MAIL = /^(gmail|googlemail|yahoo|ymail|hotmail|outlook|live|msn|icloud|me|aol|proton|protonmail|gmx|mail|zoho|yandex)\./;
export function leadKeys({ email = '', phone = '', whatsapp = '', website = '', company = '' }) {
  const e = String(email).trim().toLowerCase();
  const digits = String(phone || whatsapp).replace(/\D/g, '');
  let domain = '';
  try { if (website) domain = new URL(/^https?:\/\//i.test(website) ? website : `https://${website}`).hostname.toLowerCase().replace(/^www\./, ''); } catch { /* not a web address */ }
  const mailDomain = e.split('@')[1] || '';
  if (!domain && mailDomain && !FREE_MAIL.test(mailDomain)) domain = mailDomain;
  const co = String(company).toLowerCase().replace(/&/g, ' and ').replace(/\b(ltd|limited|llc|inc|plc|pvt|private|co|company|corp|corporation|gmbh|llp)\b\.?/g, '').replace(/[^a-z0-9]/g, '');
  return { email_key: e, phone_key: digits.length >= 8 ? digits.slice(-10) : '', domain_key: domain, company_key: co.length >= 3 ? co : '' };
}

// leads of any marketer that are still protected (open, or won, within the protection days)
export async function findDuplicates(keys, { excludeId = null, excludeEnquiry = null, protectDays = 180 } = {}) {
  const conds = []; const args = [protectDays, excludeId || 0];
  for (const k of ['email_key', 'phone_key', 'domain_key', 'company_key']) if (keys[k]) { args.push(keys[k]); conds.push(`${k} = $${args.length}`); }
  if (!conds.length) return { leads: [], client: null, enquiry: null };
  const leads = await db.rows(`SELECT id, lead_no, marketer_id, client_name, company, status, created_at FROM partner_leads
    WHERE id <> $2 AND (${conds.join(' OR ')}) AND status NOT IN ('lost', 'rejected') AND (status = 'won' OR created_at > now() - make_interval(days => $1::int))
    ORDER BY created_at LIMIT 5`, args);
  const client = keys.email_key ? await db.one('SELECT id, name, company FROM clients WHERE lower(email) = $1 LIMIT 1', [keys.email_key]) : null;
  // (the enquiry a referral-link lead was made from is that lead itself, not a duplicate)
  const enquiry = keys.email_key ? await db.one(`SELECT id, name, created_at FROM enquiries WHERE lower(email) = $1 AND status <> 'spam' AND id <> $3
    AND created_at > now() - make_interval(days => $2::int) ORDER BY created_at LIMIT 1`, [keys.email_key, protectDays, excludeEnquiry || 0]) : null;
  return { leads, client, enquiry };
}

/* ---------- commission rates ---------- */
export function effectiveRate(s, marketer, service, today = new Date().toISOString().slice(0, 10)) {
  if (service?.campaign_type && service.campaign_rate != null && (!service.campaign_from || service.campaign_from <= today) && (!service.campaign_until || service.campaign_until >= today)) {
    return { rate_type: service.campaign_type, rate: Number(service.campaign_rate), source: `Campaign: ${service.campaign_name || service.name}` };
  }
  if (marketer?.rate_type && marketer.rate != null) return { rate_type: marketer.rate_type, rate: Number(marketer.rate), source: 'Marketer rate' };
  if (service?.rate_type && service.rate != null) return { rate_type: service.rate_type, rate: Number(service.rate), source: `Service: ${service.name}` };
  return { rate_type: s.partners.defaultType, rate: Number(s.partners.defaultRate), source: 'Default rate' };
}

// full commission (in cents) earned once `baseCents` of the contract has been paid
export function commissionAt(project, baseCents) {
  const value = cents(project.contract_value);
  const base = Math.max(0, Math.min(value, baseCents));
  if (project.rate_type === 'fixed') return Math.round((cents(project.rate) * base) / value);
  return Math.round((base * Number(project.rate)) / 100);
}

/* verify a client payment and create its one commission line (inside a transaction) */
export async function verifyPayment(q, paymentId, user) {
  const p = (await q.query('UPDATE partner_payments SET verified = TRUE, verified_by = $2, verified_at = now() WHERE id = $1 AND NOT verified RETURNING *', [paymentId, user.id])).rows[0];
  if (!p) throw new HttpError(409, 'This payment is already verified');
  const pr = (await q.query('SELECT * FROM partner_projects WHERE id = $1 FOR UPDATE', [p.project_id])).rows[0];
  const before = cents((await q.query('SELECT coalesce(sum(amount), 0) AS s FROM partner_payments WHERE project_id = $1 AND verified AND id <> $2', [pr.id, p.id])).rows[0].s);
  const after = before + cents(p.amount);
  const clamp = (x) => Math.max(0, Math.min(cents(pr.contract_value), x));
  const line = commissionAt(pr, after) - commissionAt(pr, before);
  const c = (await q.query(`INSERT INTO partner_commissions (marketer_id, project_id, payment_id, kind, amount, currency, base_amount, rate_type, rate, status, note, created_by)
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12) RETURNING *`,
  [pr.marketer_id, pr.id, p.id, Number(p.amount) < 0 ? 'refund' : 'payment', money(line), pr.currency, money(clamp(after) - clamp(before)), pr.rate_type, pr.rate,
    line === 0 ? 'cancelled' : 'pending', line === 0 ? 'No commission: the contract value was already fully paid' : `${pr.project_no}: ${p.reference || 'payment'} of ${pr.currency} ${Number(p.amount).toFixed(2)} on ${p.received_on}`, user.id])).rows[0];
  return { payment: p, project: pr, commission: c };
}

// balances of one marketer, per currency (amounts in pounds/dollars, not cents)
export async function balances(marketerId) {
  const rows = await db.rows(`SELECT currency,
      coalesce(sum(amount) FILTER (WHERE status = 'pending'), 0) AS pending,
      coalesce(sum(amount) FILTER (WHERE status = 'approved' AND payout_id IS NULL), 0) AS available,
      coalesce(sum(amount) FILTER (WHERE status = 'approved' AND payout_id IS NOT NULL), 0) AS requested,
      coalesce(sum(amount) FILTER (WHERE status = 'paid'), 0) AS paid,
      coalesce(sum(amount) FILTER (WHERE status IN ('pending', 'approved', 'paid')), 0) AS earned
    FROM partner_commissions WHERE marketer_id = $1 GROUP BY currency ORDER BY currency`, [marketerId]);
  return rows.map((r) => ({ currency: r.currency, pending: Number(r.pending), available: Number(r.available), requested: Number(r.requested), paid: Number(r.paid), earned: Number(r.earned) }));
}

/* ---------- notifications, emails and the activity / fraud log ---------- */
export async function notify(marketerId, title, body = '', link = '', { email = true } = {}) {
  await db.query('INSERT INTO partner_notifications (marketer_id, title, body, link) VALUES ($1, $2, $3, $4)', [marketerId, title.slice(0, 200), body.slice(0, 2000), link]);
  if (!email) return;
  const s = await getSettings();
  if (!s.partners.emailMarketers) return;
  const m = await db.one("SELECT name, email FROM marketers WHERE id = $1 AND status = 'approved'", [marketerId]);
  if (!m) return;
  sendMail({ to: m.email, subject: `${title} | ${s.company.name} partners`, text: `Hello ${m.name.split(' ')[0]},\n\n${title}.${body ? `\n\n${body}` : ''}\n\nSign in: ${config.siteUrl}/partner${link}\n\n${s.company.name}\n` }).catch(() => null);
}
export async function notifyTeam(subject, text) {
  const s = await getSettings();
  const to = s.partners.notifyEmail || s.booking.notifyEmail || s.company.email;
  return sendMail({ to, subject, text: `${text}\n\nOpen the admin: ${config.siteUrl}/admin/marketers\n` }).then(() => true, () => false);
}
export async function activity(req, marketerId, action, summary, flag = false) {
  await db.query('INSERT INTO partner_activity (marketer_id, action, summary, flag, ip) VALUES ($1, $2, $3, $4, $5)',
    [marketerId || null, action, String(summary || '').slice(0, 500), flag, req ? clientIp(req) : null]).catch(() => null);
}

/* ---------- files (never public: staff, or the marketer they belong to) ---------- */
export const PARTNER_FILE_DIR = join(config.uploadDir, 'partner-files');
await mkdir(PARTNER_FILE_DIR, { recursive: true });
const TYPES = {
  pdf: 'application/pdf', doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  ppt: 'application/vnd.ms-powerpoint', pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', csv: 'text/csv', txt: 'text/plain', zip: 'application/zip',
};
const uploader = multer({ storage: multer.memoryStorage(), limits: { fileSize: 4 * 1024 * 1024, files: 1 } }).single('file');
export const partnerUpload = (req, res, next) => uploader(req, res, (err) => (err ? next(new HttpError(422, err.code === 'LIMIT_FILE_SIZE' ? 'Files must be under 4 MB' : 'Upload failed')) : next()));
export async function saveFile(file, ownerKind, ownerId, { userId = null, marketerId = null } = {}) {
  if (!file) throw bad('Choose a file', { file: 'Required' });
  const ext = extname(file.originalname || '').slice(1).toLowerCase();
  if (!TYPES[ext]) throw bad('Use a PDF, Word, Excel, PowerPoint, image, CSV, text or ZIP file', { file: 'Unsupported type' });
  const name = `${Date.now().toString(36)}-${randomBytes(8).toString('hex')}.${ext}`;
  await writeFile(join(PARTNER_FILE_DIR, name), file.buffer);
  const original = String(file.originalname).replace(/[^\w .()-]/g, '_').slice(0, 120);
  return db.one('INSERT INTO partner_files (owner_kind, owner_id, file, name, mime, size, user_id, marketer_id) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id, owner_kind, owner_id, name, mime, size, created_at',
    [ownerKind, ownerId, name, original, TYPES[ext], file.size, userId, marketerId]);
}
export function sendFile(res, f) {
  const path = join(PARTNER_FILE_DIR, f.file.replace(/[^a-z0-9._-]/gi, ''));
  if (!existsSync(path)) throw notFound('The file is missing');
  res.set({ 'Content-Type': f.mime, 'Content-Disposition': `attachment; filename="${f.name.replace(/"/g, '')}"`, 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' });
  createReadStream(path).pipe(res);
}
export const filesOf = (kind, ids) => (ids.length ? db.rows('SELECT id, owner_kind, owner_id, name, mime, size, created_at FROM partner_files WHERE owner_kind = $1 AND owner_id = ANY($2::int[]) ORDER BY created_at', [kind, ids]) : []);

// CSV with a guard against spreadsheet formulas
const cell = (v) => { let s = v == null ? '' : String(v); if (typeof v !== 'number' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`; return `"${s.replace(/"/g, '""')}"`; };
export function sendCsv(res, name, head, rows) {
  res.set('Content-Type', 'text/csv; charset=utf-8');
  res.set('Content-Disposition', `attachment; filename="${name}-${new Date().toISOString().slice(0, 10)}.csv"`);
  res.send(`\uFEFF${[head.map(cell).join(','), ...rows.map((r) => r.map(cell).join(','))].join('\r\n')}`);
}
