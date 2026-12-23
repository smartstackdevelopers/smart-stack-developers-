/* Clients, quotations, invoices and what clients see in their portal (projects, updates, files). */
import { Router } from 'express';
import { createReadStream, existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { randomBytes } from 'node:crypto';
import multer from 'multer';
import { db } from '../db.js';
import { audit } from '../audit.js';
import { requireAccess } from '../auth.js';
import { config } from '../config.js';
import { can } from '../roles.js';
import { sendMail } from '../mailer.js';
import { removeFile } from '../uploads.js';
import { bad, clean, HttpError, notFound, page } from '../util.js';
import { getSettings } from './settings.js';

export const FILE_DIR = join(config.uploadDir, 'client-files');
await mkdir(FILE_DIR, { recursive: true });
// requests pass through the website (about 4.5 MB limit), so files stay under 4 MB
const fileUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 4 * 1024 * 1024, files: 1 } }).single('file');
const FILE_TYPES = {
  pdf: 'application/pdf', doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  ppt: 'application/vnd.ms-powerpoint', pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  csv: 'text/csv', txt: 'text/plain', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif', zip: 'application/zip',
};

export const token = () => randomBytes(18).toString('hex');
export const docUrl = (kind, t) => `${config.siteUrl}/${kind}/${t}`;
const id = (req) => Number(req.params.id) || 0;

/* ---------- money ---------- */
// lines in pounds as typed; every sum is worked out in pence so nothing is lost to rounding
export function cleanItems(items) {
  if (!Array.isArray(items) || !items.length) throw bad('Add at least one line', { items: 'Add a line' });
  if (items.length > 50) throw bad('Keep it to 50 lines');
  return items.map((x, i) => {
    const text = String(x?.text || '').replace(/\s+/g, ' ').trim().slice(0, 300);
    const qty = Math.round(Number(x?.qty) * 100) / 100;
    const price = Math.round(Number(x?.price) * 100) / 100;
    if (!text) throw bad(`Line ${i + 1}: describe the work`);
    if (!(qty > 0) || qty > 100000) throw bad(`Line ${i + 1}: check the quantity`);
    if (!(price >= 0) || price > 10000000) throw bad(`Line ${i + 1}: check the price`);
    return { text, qty, price };
  });
}
export function totals(items, vatRate) {
  const lines = (items || []).map((x) => ({ ...x, amount: Math.round(Number(x.qty) * Math.round(Number(x.price) * 100)) }));
  const net = lines.reduce((n, l) => n + l.amount, 0);
  const vat = Math.round((net * Number(vatRate || 0)) / 100);
  return { lines, net, vat, total: net + vat };
}

async function insertNumbered(table, prefix, build) {
  const year = new Date().getFullYear();
  for (let tries = 0; tries < 5; tries += 1) {
    const last = await db.one(`SELECT number FROM ${table} WHERE number LIKE $1 ORDER BY id DESC LIMIT 1`, [`${prefix}-${year}-%`]);
    const n = (last ? Number(last.number.split('-').pop()) || 0 : 0) + 1 + tries;
    try { return await build(`${prefix}-${year}-${String(n).padStart(3, '0')}`); } catch (e) { if (e.code !== '23505') throw e; }
  }
  throw new HttpError(409, 'Could not pick a number. Please try again.');
}

const addDays = (days) => new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);

async function emailDoc(to, subject, text) {
  if (!to) throw bad('Add the client’s email address first');
  try { await sendMail({ to, subject, text }); } catch (e) {
    throw new HttpError(409, e.status === 409 ? 'Email sending is not set up yet. Copy the link and send it yourself, then mark it as sent.'
      : `Could not email it (${String(e.response || e.message).slice(0, 120)}). Copy the link and send it yourself.`);
  }
}

/* ---------- clients ---------- */
export const clientRoutes = Router();
const cl = Router();
cl.use(requireAccess('clients'));
const CLIENT_FIELDS = {
  name: { type: 'text', max: 120, required: true }, company: { type: 'text', max: 120 }, email: { type: 'email' }, phone: { type: 'text', max: 40 },
  address: { type: 'long', max: 300 }, vat_number: { type: 'text', max: 30 }, notes: { type: 'long', max: 4000 },
};
cl.get('/', async (req, res) => {
  const { page: p, size, offset } = page(req.query);
  const args = []; let w = '';
  if (req.query.q) { args.push(`%${String(req.query.q).slice(0, 100)}%`); w = 'WHERE name ILIKE $1 OR company ILIKE $1 OR email ILIKE $1'; }
  const total = Number((await db.one(`SELECT count(*)::int AS n FROM clients ${w}`, args)).n);
  const rows = await db.rows(`SELECT c.*,
      (SELECT count(*)::int FROM client_projects p WHERE p.client_id = c.id AND p.status <> 'done') AS active_projects,
      (SELECT count(*)::int FROM quotes q WHERE q.client_id = c.id AND q.status = 'sent') AS open_quotes,
      (SELECT count(*)::int FROM invoices i WHERE i.client_id = c.id AND i.status = 'sent') AS unpaid_invoices
    FROM clients c ${w} ORDER BY c.updated_at DESC LIMIT $${args.length + 1} OFFSET $${args.length + 2}`, [...args, size, offset]);
  res.json({ rows: rows.map((r) => ({ ...r, portal_token: undefined })), total, page: p, size });
});
cl.get('/:id', async (req, res) => {
  const c = await db.one('SELECT * FROM clients WHERE id = $1', [id(req)]);
  if (!c) throw notFound();
  const [projects, updates, files, quotes, invoices, enquiries] = await Promise.all([
    db.rows('SELECT * FROM client_projects WHERE client_id = $1 ORDER BY (status = \'done\'), updated_at DESC', [c.id]),
    db.rows('SELECT u.* FROM client_updates u JOIN client_projects p ON p.id = u.project_id WHERE p.client_id = $1 ORDER BY u.created_at DESC', [c.id]),
    db.rows('SELECT id, project_id, original_name, mime, size, created_at FROM client_files WHERE client_id = $1 ORDER BY created_at DESC', [c.id]),
    db.rows('SELECT id, number, title, status, items, vat_rate, valid_until, created_at FROM quotes WHERE client_id = $1 ORDER BY id DESC', [c.id]),
    can(req.user.role, 'billing') ? db.rows('SELECT id, number, title, status, items, vat_rate, due_date, issue_date FROM invoices WHERE client_id = $1 ORDER BY id DESC', [c.id]) : null,
    db.rows('SELECT id, name, status, service, value_gbp, created_at FROM enquiries WHERE client_id = $1 ORDER BY id DESC', [c.id]),
  ]);
  const withTotal = (d) => ({ ...d, total: totals(d.items, d.vat_rate).total, items: undefined });
  res.json({
    ...c, portal_token: undefined, portalUrl: c.portal_on && c.portal_token ? docUrl('portal', c.portal_token) : null,
    projects: projects.map((p) => ({ ...p, updates: updates.filter((u) => u.project_id === p.id) })),
    files, quotes: quotes.map(withTotal), invoices: invoices && invoices.map(withTotal), enquiries,
  });
});
cl.post('/', async (req, res) => {
  const d = clean(req.body, CLIENT_FIELDS);
  const c = await db.one('INSERT INTO clients (name, company, email, phone, address, vat_number, notes, created_by) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *',
    [d.name, d.company, d.email, d.phone, d.address, d.vat_number, d.notes, req.user.id]);
  await audit(req, 'create', 'client', c.id, `Added client ${c.name}`);
  res.status(201).json({ ...c, portal_token: undefined });
});
cl.put('/:id', async (req, res) => {
  const d = clean(req.body, CLIENT_FIELDS);
  const c = await db.one('UPDATE clients SET name = $2, company = $3, email = $4, phone = $5, address = $6, vat_number = $7, notes = $8, updated_at = now() WHERE id = $1 RETURNING *',
    [id(req), d.name, d.company, d.email, d.phone, d.address, d.vat_number, d.notes]);
  if (!c) throw notFound();
  await audit(req, 'update', 'client', c.id, `Updated client ${c.name}`);
  res.json({ ...c, portal_token: undefined });
});
cl.delete('/:id', requireAccess('settings'), async (req, res) => {
  const c = await db.one('SELECT id, name FROM clients WHERE id = $1', [id(req)]);
  if (!c) throw notFound();
  if (await db.one('SELECT 1 AS x FROM invoices WHERE client_id = $1 UNION SELECT 1 FROM quotes WHERE client_id = $1 LIMIT 1', [c.id])) {
    throw bad('This client has quotes or invoices, which must be kept for your records.');
  }
  const files = await db.rows('SELECT file FROM client_files WHERE client_id = $1', [c.id]);
  await db.query('DELETE FROM clients WHERE id = $1', [c.id]);
  await Promise.all(files.map((f) => removeFile(FILE_DIR, f.file)));
  await audit(req, 'delete', 'client', c.id, `Deleted client ${c.name}`);
  res.json({ ok: true });
});

// the private portal link: on / off, or a new link (the old one stops working)
cl.post('/:id/portal', async (req, res) => {
  const c = await db.one('SELECT * FROM clients WHERE id = $1', [id(req)]);
  if (!c) throw notFound();
  const on = req.body?.on !== false;
  const t = req.body?.newLink || !c.portal_token ? token() : c.portal_token;
  await db.query('UPDATE clients SET portal_on = $2, portal_token = $3, updated_at = now() WHERE id = $1', [c.id, on, t]);
  await audit(req, 'update', 'client', c.id, `${on ? (req.body?.newLink ? 'Made a new portal link' : 'Opened the portal') : 'Closed the portal'} for ${c.name}`);
  res.json({ portalUrl: on ? docUrl('portal', t) : null });
});
cl.post('/:id/portal/email', async (req, res) => {
  const c = await db.one('SELECT * FROM clients WHERE id = $1', [id(req)]);
  if (!c?.portal_on) throw bad('Open the portal first');
  const s = await getSettings();
  await emailDoc(c.email, `Your project page at ${s.company.name}`,
    `Hello ${c.name.split(/\s+/)[0]},\n\nYou can follow your project, download files and see quotes and invoices here:\n${docUrl('portal', c.portal_token)}\n\nKeep this link private: anyone with it can see the page.\n\n${s.company.name}\n`);
  await audit(req, 'update', 'client', c.id, `Emailed the portal link to ${c.name}`);
  res.json({ ok: true });
});

/* projects and updates the client sees */
const PROJECT_FIELDS = {
  title: { type: 'text', max: 160, required: true }, status: { type: 'enum', values: ['planning', 'in_progress', 'review', 'done', 'on_hold'] },
  progress: { type: 'int', min: 0, max: 100, default: 0 }, start_date: { type: 'date' }, due_date: { type: 'date' }, summary: { type: 'long', max: 3000 },
};
cl.post('/:id/projects', async (req, res) => {
  const d = clean(req.body, PROJECT_FIELDS);
  if (!(await db.one('SELECT id FROM clients WHERE id = $1', [id(req)]))) throw notFound();
  const p = await db.one('INSERT INTO client_projects (client_id, title, status, progress, start_date, due_date, summary) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *',
    [id(req), d.title, d.status, d.progress, d.start_date, d.due_date, d.summary]);
  await audit(req, 'create', 'client', id(req), `Added project "${p.title}"`);
  res.status(201).json(p);
});
cl.put('/projects/:id', async (req, res) => {
  const d = clean(req.body, PROJECT_FIELDS);
  const p = await db.one('UPDATE client_projects SET title = $2, status = $3, progress = $4, start_date = $5, due_date = $6, summary = $7, updated_at = now() WHERE id = $1 RETURNING *',
    [id(req), d.title, d.status, d.progress, d.start_date, d.due_date, d.summary]);
  if (!p) throw notFound();
  await db.query('UPDATE clients SET updated_at = now() WHERE id = $1', [p.client_id]);
  res.json(p);
});
cl.delete('/projects/:id', async (req, res) => {
  const p = await db.one('DELETE FROM client_projects WHERE id = $1 RETURNING client_id, title', [id(req)]);
  if (!p) throw notFound();
  await audit(req, 'delete', 'client', p.client_id, `Deleted project "${p.title}"`);
  res.json({ ok: true });
});
cl.post('/projects/:id/updates', async (req, res) => {
  const text = String(req.body?.text || '').trim().slice(0, 3000);
  if (!text) throw bad('Write the update first');
  const p = await db.one('SELECT id, client_id FROM client_projects WHERE id = $1', [id(req)]);
  if (!p) throw notFound();
  const u = await db.one('INSERT INTO client_updates (project_id, text, by_name) VALUES ($1, $2, $3) RETURNING *', [p.id, text, req.user.name]);
  await db.query('UPDATE client_projects SET updated_at = now() WHERE id = $1', [p.id]);
  res.status(201).json(u);
});
cl.delete('/updates/:id', async (req, res) => {
  if (!(await db.one('DELETE FROM client_updates WHERE id = $1 RETURNING id', [id(req)]))) throw notFound();
  res.json({ ok: true });
});

/* files shared with the client */
cl.post('/:id/files', (req, res, next) => fileUpload(req, res, (err) => (err ? next(new HttpError(422, err.code === 'LIMIT_FILE_SIZE' ? 'Files must be under 4 MB' : 'Upload failed')) : next())), async (req, res) => {
  const c = await db.one('SELECT id, name FROM clients WHERE id = $1', [id(req)]);
  if (!c) throw notFound();
  if (!req.file) throw bad('Choose a file');
  const ext = extname(req.file.originalname || '').slice(1).toLowerCase();
  if (!FILE_TYPES[ext]) throw bad('Use a PDF, Word, Excel, PowerPoint, image, CSV, text or ZIP file');
  const name = `${Date.now().toString(36)}-${randomBytes(8).toString('hex')}.${ext}`;
  await writeFile(join(FILE_DIR, name), req.file.buffer);
  const projectId = Number(req.body?.project_id) || null;
  const original = String(req.file.originalname).replace(/[^\w .()-]/g, '_').slice(0, 120);
  const f = await db.one('INSERT INTO client_files (client_id, project_id, file, original_name, mime, size, uploaded_by) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id, project_id, original_name, mime, size, created_at',
    [c.id, projectId, name, original, FILE_TYPES[ext], req.file.size, req.user.id]);
  await audit(req, 'create', 'client', c.id, `Shared ${original} with ${c.name}`);
  res.status(201).json(f);
});
export function sendClientFile(res, f) {
  const path = join(FILE_DIR, f.file.replace(/[^a-z0-9._-]/gi, ''));
  if (!existsSync(path)) throw notFound('The file is missing');
  res.set({ 'Content-Type': f.mime, 'Content-Disposition': `attachment; filename="${f.original_name.replace(/"/g, '')}"`, 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' });
  createReadStream(path).pipe(res);
}
cl.get('/files/:id', async (req, res) => {
  const f = await db.one('SELECT * FROM client_files WHERE id = $1', [id(req)]);
  if (!f) throw notFound();
  sendClientFile(res, f);
});
cl.delete('/files/:id', async (req, res) => {
  const f = await db.one('DELETE FROM client_files WHERE id = $1 RETURNING *', [id(req)]);
  if (!f) throw notFound();
  await removeFile(FILE_DIR, f.file);
  await audit(req, 'delete', 'client', f.client_id, `Removed shared file ${f.original_name}`);
  res.json({ ok: true });
});
clientRoutes.use('/clients', cl);

/* ---------- quotes ---------- */
const qt = Router();
qt.use(requireAccess('clients'));
const QUOTE_FIELDS = {
  client_id: { type: 'int', min: 1, required: true }, enquiry_id: { type: 'int', min: 1 }, title: { type: 'text', max: 160, required: true },
  vat_rate: { type: 'int', min: 0, max: 30, default: 0 }, notes: { type: 'long', max: 4000 }, valid_until: { type: 'date' },
};
const quoteOut = (q) => ({ ...q, ...totals(q.items, q.vat_rate), url: docUrl('q', q.token), token: undefined });
qt.get('/', async (req, res) => {
  const { page: p, size, offset } = page(req.query);
  const args = []; let w = '';
  if (['draft', 'sent', 'accepted', 'declined'].includes(req.query.status)) { args.push(req.query.status); w = 'WHERE q.status = $1'; }
  const total = Number((await db.one(`SELECT count(*)::int AS n FROM quotes q ${w}`, args)).n);
  const rows = await db.rows(`SELECT q.*, c.name AS client_name, c.company AS client_company FROM quotes q JOIN clients c ON c.id = q.client_id ${w} ORDER BY q.id DESC LIMIT $${args.length + 1} OFFSET $${args.length + 2}`, [...args, size, offset]);
  res.json({ rows: rows.map(quoteOut), total, page: p, size });
});
// VAT and dates new quotes and invoices start with (from Settings → Quotes and invoices)
qt.get('/defaults', async (_req, res) => {
  const { billing: b } = await getSettings();
  res.json({ vatRate: b.vatRegistered ? b.vatRate : 0, quoteDays: b.quoteDays, paymentDays: b.paymentDays, vatRegistered: b.vatRegistered });
});
qt.get('/:id', async (req, res) => {
  const q = await db.one('SELECT q.*, c.name AS client_name, c.email AS client_email FROM quotes q JOIN clients c ON c.id = q.client_id WHERE q.id = $1', [id(req)]);
  if (!q) throw notFound();
  const inv = await db.one('SELECT id, number FROM invoices WHERE quote_id = $1 ORDER BY id DESC LIMIT 1', [q.id]);
  res.json({ ...quoteOut(q), invoice: inv });
});
qt.post('/', async (req, res) => {
  const d = clean(req.body, QUOTE_FIELDS);
  const items = cleanItems(req.body?.items);
  if (!(await db.one('SELECT id FROM clients WHERE id = $1', [d.client_id]))) throw bad('Choose a client');
  const s = await getSettings();
  const q = await insertNumbered('quotes', 'Q', (number) => db.one(
    `INSERT INTO quotes (number, client_id, enquiry_id, title, items, vat_rate, notes, valid_until, token, created_by) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`,
    [number, d.client_id, d.enquiry_id, d.title, JSON.stringify(items), d.vat_rate, d.notes, d.valid_until || addDays(s.billing.quoteDays), token(), req.user.id]));
  await audit(req, 'create', 'quote', q.id, `Created quote ${q.number}: ${q.title}`);
  res.status(201).json(quoteOut(q));
});
qt.put('/:id', async (req, res) => {
  const old = await db.one('SELECT * FROM quotes WHERE id = $1', [id(req)]);
  if (!old) throw notFound();
  if (['accepted', 'declined'].includes(old.status)) throw bad('This quote has been answered and cannot change. Make a new one.');
  const d = clean(req.body, QUOTE_FIELDS);
  const items = cleanItems(req.body?.items);
  const q = await db.one('UPDATE quotes SET client_id = $2, enquiry_id = $3, title = $4, items = $5, vat_rate = $6, notes = $7, valid_until = $8, updated_at = now() WHERE id = $1 RETURNING *',
    [old.id, d.client_id, d.enquiry_id, d.title, JSON.stringify(items), d.vat_rate, d.notes, d.valid_until]);
  await audit(req, 'update', 'quote', q.id, `Updated quote ${q.number}`);
  res.json(quoteOut(q));
});
// email = true sends the link to the client; false only records that it was sent another way
qt.post('/:id/send', async (req, res) => {
  const q = await db.one('SELECT q.*, c.name AS client_name, c.email AS client_email FROM quotes q JOIN clients c ON c.id = q.client_id WHERE q.id = $1', [id(req)]);
  if (!q) throw notFound();
  if (['accepted', 'declined'].includes(q.status)) throw bad('This quote has already been answered');
  if (req.body?.email) {
    const s = await getSettings();
    await emailDoc(q.client_email, `Quotation ${q.number}: ${q.title}`,
      `Hello ${q.client_name.split(/\s+/)[0]},\n\nThank you for your time. Your quotation "${q.title}" is ready:\n${docUrl('q', q.token)}\n\nYou can accept it on that page, or simply reply to this email with any questions.\n\nBest regards,\n${s.company.name}\n`);
  }
  const r = await db.one("UPDATE quotes SET status = 'sent', sent_at = coalesce(sent_at, now()), updated_at = now() WHERE id = $1 RETURNING *", [q.id]);
  if (q.enquiry_id) await db.query("UPDATE enquiries SET status = 'proposal', updated_at = now() WHERE id = $1 AND status IN ('new', 'contacted', 'qualified')", [q.enquiry_id]);
  await audit(req, 'update', 'quote', q.id, `${req.body?.email ? 'Emailed' : 'Marked as sent'} quote ${q.number}`);
  res.json(quoteOut(r));
});
qt.delete('/:id', async (req, res) => {
  const q = await db.one("DELETE FROM quotes WHERE id = $1 AND status = 'draft' RETURNING number", [id(req)]);
  if (!q) throw bad('Only a draft quote can be deleted');
  await audit(req, 'delete', 'quote', id(req), `Deleted draft quote ${q.number}`);
  res.json({ ok: true });
});
clientRoutes.use('/quotes', qt);

/* ---------- invoices ---------- */
const inv = Router();
inv.use(requireAccess('billing'));
const INVOICE_FIELDS = {
  client_id: { type: 'int', min: 1, required: true }, title: { type: 'text', max: 160, required: true },
  vat_rate: { type: 'int', min: 0, max: 30, default: 0 }, notes: { type: 'long', max: 4000 }, issue_date: { type: 'date' }, due_date: { type: 'date' },
};
const isOverdue = (i) => i.status === 'sent' && i.due_date && String(i.due_date).slice(0, 10) < new Date().toISOString().slice(0, 10);
const invoiceOut = (i) => ({ ...i, ...totals(i.items, i.vat_rate), overdue: isOverdue(i), url: docUrl('invoice', i.token), token: undefined });
inv.get('/', async (req, res) => {
  const { page: p, size, offset } = page(req.query);
  const args = []; let w = '';
  if (req.query.status === 'overdue') w = "WHERE i.status = 'sent' AND i.due_date < CURRENT_DATE";
  else if (['draft', 'sent', 'paid', 'void'].includes(req.query.status)) { args.push(req.query.status); w = 'WHERE i.status = $1'; }
  const total = Number((await db.one(`SELECT count(*)::int AS n FROM invoices i ${w}`, args)).n);
  const rows = await db.rows(`SELECT i.*, c.name AS client_name, c.company AS client_company FROM invoices i JOIN clients c ON c.id = i.client_id ${w} ORDER BY i.id DESC LIMIT $${args.length + 1} OFFSET $${args.length + 2}`, [...args, size, offset]);
  const open = (await db.rows("SELECT items, vat_rate, due_date, status FROM invoices WHERE status = 'sent'")).map(invoiceOut);
  const paidMonth = (await db.rows("SELECT items, vat_rate FROM invoices WHERE status = 'paid' AND paid_at >= date_trunc('month', now())")).reduce((n, i) => n + totals(i.items, i.vat_rate).total, 0);
  res.json({
    rows: rows.map(invoiceOut), total, page: p, size,
    summary: { outstanding: open.reduce((n, i) => n + i.total, 0), overdue: open.filter((i) => i.overdue).reduce((n, i) => n + i.total, 0), overdueCount: open.filter((i) => i.overdue).length, paidMonth },
  });
});
inv.get('/:id', async (req, res) => {
  const i = await db.one('SELECT i.*, c.name AS client_name, c.email AS client_email FROM invoices i JOIN clients c ON c.id = i.client_id WHERE i.id = $1', [id(req)]);
  if (!i) throw notFound();
  res.json(invoiceOut(i));
});
async function createInvoice(req, d, items, quoteId = null) {
  const s = await getSettings();
  const issue = d.issue_date || new Date().toISOString().slice(0, 10);
  const due = d.due_date || new Date(Date.parse(`${issue}T00:00:00Z`) + s.billing.paymentDays * 86400000).toISOString().slice(0, 10);
  const i = await insertNumbered('invoices', 'INV', (number) => db.one(
    'INSERT INTO invoices (number, client_id, quote_id, title, items, vat_rate, notes, issue_date, due_date, token, created_by) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *',
    [number, d.client_id, quoteId, d.title, JSON.stringify(items), d.vat_rate, d.notes || '', issue, due, token(), req.user.id]));
  await audit(req, 'create', 'invoice', i.id, `Created invoice ${i.number}: ${i.title}`);
  return i;
}
inv.post('/', async (req, res) => {
  const d = clean(req.body, INVOICE_FIELDS);
  const items = cleanItems(req.body?.items);
  if (!(await db.one('SELECT id FROM clients WHERE id = $1', [d.client_id]))) throw bad('Choose a client');
  res.status(201).json(invoiceOut(await createInvoice(req, d, items)));
});
inv.post('/from-quote/:id', async (req, res) => {
  const q = await db.one('SELECT * FROM quotes WHERE id = $1', [id(req)]);
  if (!q) throw notFound();
  const i = await createInvoice(req, { client_id: q.client_id, title: q.title, vat_rate: Number(q.vat_rate), notes: '' }, q.items, q.id);
  res.status(201).json(invoiceOut(i));
});
inv.put('/:id', async (req, res) => {
  const old = await db.one('SELECT * FROM invoices WHERE id = $1', [id(req)]);
  if (!old) throw notFound();
  if (old.status !== 'draft') throw bad('Only a draft invoice can be changed. Void it and make a new one if needed.');
  const d = clean(req.body, INVOICE_FIELDS);
  const items = cleanItems(req.body?.items);
  const i = await db.one('UPDATE invoices SET client_id = $2, title = $3, items = $4, vat_rate = $5, notes = $6, issue_date = coalesce($7, issue_date), due_date = $8, updated_at = now() WHERE id = $1 RETURNING *',
    [old.id, d.client_id, d.title, JSON.stringify(items), d.vat_rate, d.notes, d.issue_date, d.due_date]);
  await audit(req, 'update', 'invoice', i.id, `Updated invoice ${i.number}`);
  res.json(invoiceOut(i));
});
inv.post('/:id/send', async (req, res) => {
  const i = await db.one('SELECT i.*, c.name AS client_name, c.email AS client_email FROM invoices i JOIN clients c ON c.id = i.client_id WHERE i.id = $1', [id(req)]);
  if (!i) throw notFound();
  if (['paid', 'void'].includes(i.status)) throw bad(`This invoice is ${i.status}`);
  if (req.body?.email) {
    const s = await getSettings();
    const t = totals(i.items, i.vat_rate).total;
    await emailDoc(i.client_email, `Invoice ${i.number} from ${s.company.name}`,
      `Hello ${i.client_name.split(/\s+/)[0]},\n\nPlease find invoice ${i.number} for £${(t / 100).toFixed(2)}, due ${String(i.due_date).slice(0, 10)}:\n${docUrl('invoice', i.token)}\n\nPayment details are on the invoice. Thank you.\n\n${s.company.name}\n`);
  }
  const r = await db.one("UPDATE invoices SET status = 'sent', sent_at = coalesce(sent_at, now()), updated_at = now() WHERE id = $1 RETURNING *", [i.id]);
  await audit(req, 'update', 'invoice', i.id, `${req.body?.email ? 'Emailed' : 'Marked as sent'} invoice ${i.number}`);
  res.json(invoiceOut(r));
});
inv.post('/:id/paid', async (req, res) => {
  const r = await db.one("UPDATE invoices SET status = 'paid', paid_at = coalesce($2::date::timestamptz, now()), updated_at = now() WHERE id = $1 AND status IN ('sent', 'draft') RETURNING *", [id(req), req.body?.date || null]);
  if (!r) throw bad('Only a sent invoice can be marked as paid');
  await audit(req, 'update', 'invoice', r.id, `Invoice ${r.number} paid`);
  res.json(invoiceOut(r));
});
inv.post('/:id/void', async (req, res) => {
  const r = await db.one("UPDATE invoices SET status = 'void', updated_at = now() WHERE id = $1 AND status IN ('sent', 'draft') RETURNING *", [id(req)]);
  if (!r) throw bad('A paid invoice cannot be voided');
  await audit(req, 'update', 'invoice', r.id, `Voided invoice ${r.number}`);
  res.json(invoiceOut(r));
});
inv.delete('/:id', async (req, res) => {
  const r = await db.one("DELETE FROM invoices WHERE id = $1 AND status = 'draft' RETURNING number", [id(req)]);
  if (!r) throw bad('Only a draft invoice can be deleted; void a sent one instead');
  await audit(req, 'delete', 'invoice', id(req), `Deleted draft invoice ${r.number}`);
  res.json({ ok: true });
});
clientRoutes.use('/invoices', inv);
