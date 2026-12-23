/* Everything behind the admin sign-in. Each section checks the person's role. */
import { Router } from 'express';
import { createReadStream, existsSync } from 'node:fs';
import { join } from 'node:path';
import { db } from '../db.js';
import { audit } from '../audit.js';
import { checkPasswordRules, hashPassword, publicUser, requireAccess, requireAuth } from '../auth.js';
import { JOB_FIELDS, POST_FIELDS, PROJECT_FIELDS } from '../content.js';
import { ROLES } from '../roles.js';
import { CV_DIR, IMAGE_DIR, imageUpload, removeFile, saveImage } from '../uploads.js';
import { bad, clean, HttpError, notFound, page } from '../util.js';
import { crudRoutes } from './crud.js';
import { settingsRoutes } from './settings.js';
import { marketingRoutes, newsletterDraft } from './marketing.js';
import { clientRoutes } from './clients.js';
import { bookingAdmin } from './booking.js';
import { hiringRoutes, reviewRoutes } from './hiring.js';
import { insightsAdmin } from './insights.js';
import { growthAdmin } from './growth.js';
import { whatsappRoutes } from './whatsapp.js';
import { suiteAdmin } from './suite.js';
import { partnersAdmin } from './partnersAdmin.js';

export const adminRoutes = Router();
adminRoutes.use(requireAuth);

const id = (req) => Number(req.params.id) || 0;
const note = (req, text) => ({ at: new Date().toISOString(), by: req.user.name, text: String(text).slice(0, 2000) });

/* ---------- dashboard ---------- */
adminRoutes.get('/dashboard', requireAccess('dashboard'), async (_req, res) => {
  const n = async (sql) => Number((await db.one(sql)).n);
  const [enqNew, enq30, appsActive, apps30, jobsOpen, postsLive, projectsLive, users, followDue, callsSoon, interviewsSoon] = await Promise.all([
    n("SELECT count(*)::int AS n FROM enquiries WHERE status = 'new'"),
    n("SELECT count(*)::int AS n FROM enquiries WHERE created_at > now() - interval '30 days' AND status <> 'spam'"),
    n("SELECT count(*)::int AS n FROM applications WHERE stage NOT IN ('hired', 'rejected')"),
    n("SELECT count(*)::int AS n FROM applications WHERE created_at > now() - interval '30 days'"),
    n("SELECT count(*)::int AS n FROM jobs WHERE status = 'open'"),
    n("SELECT count(*)::int AS n FROM posts WHERE status = 'published'"),
    n("SELECT count(*)::int AS n FROM projects WHERE status = 'published'"),
    n('SELECT count(*)::int AS n FROM users WHERE active'),
    n("SELECT count(*)::int AS n FROM enquiries WHERE follow_up_on <= CURRENT_DATE AND status IN ('new', 'contacted', 'qualified', 'proposal')"),
    n("SELECT count(*)::int AS n FROM bookings WHERE status = 'confirmed' AND starts_at > now() AND starts_at < now() + interval '7 days'"),
    n("SELECT count(*)::int AS n FROM interviews WHERE status = 'scheduled' AND starts_at > now() AND starts_at < now() + interval '7 days'"),
  ]);
  const days = async (table, extra = '') => db.rows(
    `SELECT to_char(d, 'YYYY-MM-DD') AS day, (SELECT count(*)::int FROM ${table} t WHERE t.created_at >= d AND t.created_at < d + interval '1 day' ${extra}) AS n
     FROM generate_series(date_trunc('day', now()) - interval '29 days', date_trunc('day', now()), interval '1 day') d ORDER BY d`);
  const [enqDays, appDays, stages, enqStatus, services, recentEnq, recentApps, activity] = await Promise.all([
    days('enquiries', "AND t.status <> 'spam'"),
    days('applications'),
    db.rows('SELECT stage, count(*)::int AS n FROM applications GROUP BY stage'),
    db.rows('SELECT status, count(*)::int AS n FROM enquiries GROUP BY status'),
    db.rows("SELECT coalesce(nullif(service, ''), 'Other') AS service, count(*)::int AS n FROM enquiries WHERE status <> 'spam' GROUP BY 1 ORDER BY 2 DESC LIMIT 8"),
    db.rows('SELECT id, name, email, service, status, created_at FROM enquiries ORDER BY created_at DESC LIMIT 6'),
    db.rows('SELECT id, name, job_title, stage, created_at FROM applications ORDER BY created_at DESC LIMIT 6'),
    db.rows('SELECT user_name, action, entity, summary, created_at FROM audit_log ORDER BY created_at DESC LIMIT 10'),
  ]);
  res.json({
    kpis: { enqNew, enq30, appsActive, apps30, jobsOpen, postsLive, projectsLive, users, followDue, callsSoon, interviewsSoon },
    enqDays, appDays, stages, enqStatus, services, recentEnq, recentApps, activity,
  });
});

/* ---------- enquiries ---------- */
const enq = Router();
enq.use(requireAccess('enquiries'));
const ENQ_STATUS = ['new', 'contacted', 'qualified', 'proposal', 'won', 'lost', 'spam'];

function enquiryFilter(q) {
  const where = [];
  const args = [];
  if (q.q) { args.push(`%${String(q.q).slice(0, 100)}%`); where.push(`(e.name ILIKE $${args.length} OR e.email ILIKE $${args.length} OR e.message ILIKE $${args.length})`); }
  if (q.status && ENQ_STATUS.includes(q.status)) { args.push(q.status); where.push(`e.status = $${args.length}`); }
  else if (!q.status) where.push("e.status <> 'spam'");
  if (q.service) { args.push(String(q.service)); where.push(`e.service = $${args.length}`); }
  if (q.due) where.push("e.follow_up_on <= CURRENT_DATE AND e.status NOT IN ('won', 'lost', 'spam')");
  return { w: where.length ? `WHERE ${where.join(' AND ')}` : '', args };
}

// the pipeline board: open and recently closed deals by stage, with totals
enq.get('/pipeline', async (_req, res) => {
  const rows = await db.rows(`SELECT e.id, e.name, e.email, e.service, e.budget, e.status, e.value_gbp, e.follow_up_on, e.created_at, e.closed_at, e.client_id, u.name AS assigned_name
    FROM enquiries e LEFT JOIN users u ON u.id = e.assigned_to
    WHERE e.status IN ('new', 'contacted', 'qualified', 'proposal') OR (e.status IN ('won', 'lost') AND e.closed_at > now() - interval '90 days')
    ORDER BY e.follow_up_on NULLS LAST, e.created_at DESC LIMIT 500`);
  const n = async (sql) => (await db.one(sql)).n;
  const [openValue, wonMonth, wonMonthCount, due, won90, closed90] = await Promise.all([
    n("SELECT coalesce(sum(value_gbp), 0)::int AS n FROM enquiries WHERE status IN ('new', 'contacted', 'qualified', 'proposal')"),
    n("SELECT coalesce(sum(value_gbp), 0)::int AS n FROM enquiries WHERE status = 'won' AND closed_at >= date_trunc('month', now())"),
    n("SELECT count(*)::int AS n FROM enquiries WHERE status = 'won' AND closed_at >= date_trunc('month', now())"),
    n("SELECT count(*)::int AS n FROM enquiries WHERE follow_up_on <= CURRENT_DATE AND status IN ('new', 'contacted', 'qualified', 'proposal')"),
    n("SELECT count(*)::int AS n FROM enquiries WHERE status = 'won' AND closed_at > now() - interval '90 days'"),
    n("SELECT count(*)::int AS n FROM enquiries WHERE status IN ('won', 'lost') AND closed_at > now() - interval '90 days'"),
  ]);
  res.json({ rows, totals: { openValue, wonMonth, wonMonthCount, due, winRate: closed90 ? Math.round((won90 / closed90) * 100) : null } });
});

enq.get('/', async (req, res) => {
  const { page: p, size, offset } = page(req.query);
  const { w, args } = enquiryFilter(req.query);
  const total = Number((await db.one(`SELECT count(*)::int AS n FROM enquiries e ${w}`, args)).n);
  const rows = await db.rows(
    `SELECT e.*, u.name AS assigned_name FROM enquiries e LEFT JOIN users u ON u.id = e.assigned_to ${w}
     ORDER BY e.created_at DESC LIMIT $${args.length + 1} OFFSET $${args.length + 2}`, [...args, size, offset]);
  res.json({ rows, total, page: p, size });
});

enq.get('/export.csv', async (req, res) => {
  const { w, args } = enquiryFilter(req.query);
  const rows = await db.rows(`SELECT e.* FROM enquiries e ${w} ORDER BY e.created_at DESC LIMIT 5000`, args);
  // a leading quote stops spreadsheet apps from running cell text as a formula
  const cell = (v) => { let s = v == null ? '' : String(v); if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; return `"${s.replace(/"/g, '""')}"`; };
  const head = ['Date', 'Name', 'Email', 'Phone', 'Service', 'Budget', 'Status', 'NDA', 'Page', 'Message'];
  const lines = rows.map((r) => [new Date(r.created_at).toISOString(), r.name, r.email, r.phone, r.service, r.budget, r.status, r.nda ? 'yes' : 'no', r.page, r.message].map(cell).join(','));
  await audit(req, 'export', 'enquiry', null, `Exported ${rows.length} enquiries`);
  res.set('Content-Type', 'text/csv; charset=utf-8');
  res.set('Content-Disposition', `attachment; filename="enquiries-${new Date().toISOString().slice(0, 10)}.csv"`);
  res.send(`\uFEFF${[head.join(','), ...lines].join('\r\n')}`);
});

enq.get('/:id', async (req, res) => {
  const row = await db.one('SELECT e.*, u.name AS assigned_name FROM enquiries e LEFT JOIN users u ON u.id = e.assigned_to WHERE e.id = $1', [id(req)]);
  if (!row) throw notFound();
  res.json(row);
});

enq.patch('/:id', async (req, res) => {
  const d = clean(req.body, {
    status: { type: 'enum', values: ENQ_STATUS }, assigned_to: { type: 'int', min: 1 },
    value_gbp: { type: 'int', min: 0, max: 10000000 }, follow_up_on: { type: 'date' }, lost_reason: { type: 'text', max: 200 },
  }, { partial: true });
  if ('assigned_to' in d && d.assigned_to && !(await db.one('SELECT id FROM users WHERE id = $1 AND active', [d.assigned_to]))) throw bad('Unknown team member');
  // closing a deal records when; reopening it clears that, and a closed deal needs no follow-up
  const closed = ['won', 'lost'].includes(d.status);
  if (closed) delete d.follow_up_on;
  const closing = d.status ? (closed ? ', closed_at = coalesce(closed_at, now()), follow_up_on = NULL' : ', closed_at = NULL') : '';
  const keys = Object.keys(d);
  if (!keys.length && !closing) throw bad('Nothing to change');
  const row = await db.one(`UPDATE enquiries SET ${keys.map((k, i) => `${k} = $${i + 2}`).join(', ')}${closing}, updated_at = now() WHERE id = $1 RETURNING *`, [id(req), ...keys.map((k) => d[k])]);
  if (!row) throw notFound();
  await audit(req, 'update', 'enquiry', row.id, `Enquiry from ${row.name}: ${keys.map((k) => `${k} → ${d[k] ?? 'none'}`).join(', ')}`);
  res.json(row);
});

enq.post('/:id/notes', async (req, res) => {
  const text = String(req.body?.text || '').trim();
  if (!text) throw bad('Write a note first');
  const row = await db.one("UPDATE enquiries SET notes = notes || $2::jsonb, updated_at = now() WHERE id = $1 RETURNING *", [id(req), JSON.stringify([note(req, text)])]);
  if (!row) throw notFound();
  res.json(row);
});

// a deal turns into a client (for quotes, invoices and the client portal)
enq.post('/:id/client', requireAccess('clients'), async (req, res) => {
  const e = await db.one('SELECT * FROM enquiries WHERE id = $1', [id(req)]);
  if (!e) throw notFound();
  if (e.client_id) return res.json({ clientId: e.client_id, existing: true });
  const same = await db.one('SELECT id FROM clients WHERE lower(email) = lower($1)', [e.email]);
  const c = same || await db.one('INSERT INTO clients (name, email, phone, created_by) VALUES ($1, $2, $3, $4) RETURNING id', [e.name, e.email, e.phone || '', req.user.id]);
  await db.query('UPDATE enquiries SET client_id = $2, updated_at = now() WHERE id = $1', [e.id, c.id]);
  await audit(req, 'create', 'client', c.id, `Made ${e.name} a client from their enquiry`);
  res.status(201).json({ clientId: c.id, existing: !!same });
});

enq.delete('/:id', requireAccess('settings'), async (req, res) => {
  const row = await db.one('DELETE FROM enquiries WHERE id = $1 RETURNING name', [id(req)]);
  if (!row) throw notFound();
  await audit(req, 'delete', 'enquiry', id(req), `Deleted enquiry from ${row.name}`);
  res.json({ ok: true });
});
adminRoutes.use('/enquiries', enq);

/* ---------- jobs ---------- */
adminRoutes.use('/jobs', requireAccess('jobs'), crudRoutes({
  table: 'jobs', entity: 'job', fields: JOB_FIELDS, search: ['title', 'department', 'location'],
  listExtra: ', (SELECT count(*)::int FROM applications a WHERE a.job_id = jobs.id) AS applicants, (SELECT count(*)::int FROM applications a WHERE a.job_id = jobs.id AND a.stage = \'new\') AS new_applicants',
  publishCol: 'published_at', publishWhen: (d) => d.status === 'open',
}));

/* ---------- applications ---------- */
const apps = Router();
apps.use(requireAccess('applications'));
const STAGES = ['new', 'screening', 'interview', 'offer', 'hired', 'rejected'];

apps.get('/', async (req, res) => {
  const { page: p, size, offset } = page(req.query);
  const where = [];
  const args = [];
  if (req.query.q) { args.push(`%${String(req.query.q).slice(0, 100)}%`); where.push(`(name ILIKE $${args.length} OR email ILIKE $${args.length} OR job_title ILIKE $${args.length})`); }
  if (STAGES.includes(req.query.stage)) { args.push(req.query.stage); where.push(`stage = $${args.length}`); }
  if (req.query.job === 'general') where.push('job_id IS NULL');
  else if (Number(req.query.job)) { args.push(Number(req.query.job)); where.push(`job_id = $${args.length}`); }
  const w = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const total = Number((await db.one(`SELECT count(*)::int AS n FROM applications ${w}`, args)).n);
  const rows = await db.rows(`SELECT id, job_id, job_title, name, email, phone, location, stage, rating, cv_name, created_at FROM applications ${w} ORDER BY created_at DESC LIMIT $${args.length + 1} OFFSET $${args.length + 2}`, [...args, size, offset]);
  // stage totals for the chosen job (or all jobs), for the pipeline tabs
  const jobW = req.query.job === 'general' ? 'WHERE job_id IS NULL' : Number(req.query.job) ? 'WHERE job_id = $1' : '';
  const counts = await db.rows(`SELECT stage, count(*)::int AS n FROM applications ${jobW} GROUP BY stage`, Number(req.query.job) ? [Number(req.query.job)] : []);
  res.json({ rows, total, page: p, size, counts });
});

apps.get('/:id', async (req, res) => {
  const row = await db.one('SELECT * FROM applications WHERE id = $1', [id(req)]);
  if (!row) throw notFound();
  res.json(row);
});

apps.patch('/:id', async (req, res) => {
  const d = clean(req.body, { stage: { type: 'enum', values: STAGES }, rating: { type: 'int', min: 1, max: 5 } }, { partial: true });
  const keys = Object.keys(d);
  if (!keys.length) throw bad('Nothing to change');
  const row = await db.one(`UPDATE applications SET ${keys.map((k, i) => `${k} = $${i + 2}`).join(', ')}, updated_at = now() WHERE id = $1 RETURNING *`, [id(req), ...keys.map((k) => d[k])]);
  if (!row) throw notFound();
  await audit(req, 'update', 'application', row.id, `${row.name} (${row.job_title}): ${keys.map((k) => `${k} → ${d[k] ?? 'none'}`).join(', ')}`);
  res.json(row);
});

apps.post('/:id/notes', async (req, res) => {
  const text = String(req.body?.text || '').trim();
  if (!text) throw bad('Write a note first');
  const row = await db.one("UPDATE applications SET notes = notes || $2::jsonb, updated_at = now() WHERE id = $1 RETURNING *", [id(req), JSON.stringify([note(req, text)])]);
  if (!row) throw notFound();
  res.json(row);
});

apps.get('/:id/cv', async (req, res) => {
  const row = await db.one('SELECT name, cv_file, cv_name FROM applications WHERE id = $1', [id(req)]);
  if (!row?.cv_file) throw notFound('No CV on this application');
  const path = join(CV_DIR, row.cv_file.replace(/[^a-z0-9._-]/gi, ''));
  if (!existsSync(path)) throw notFound('The CV file is missing');
  await audit(req, 'download', 'application', id(req), `Downloaded the CV of ${row.name}`);
  const ext = row.cv_file.split('.').pop();
  res.set('Content-Type', { pdf: 'application/pdf', doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }[ext] || 'application/octet-stream');
  res.set('Content-Disposition', `attachment; filename="${(row.cv_name || `cv.${ext}`).replace(/"/g, '')}"`);
  res.set('Cache-Control', 'private, no-store');
  createReadStream(path).pipe(res);
});

apps.delete('/:id', requireAccess('settings'), async (req, res) => {
  const row = await db.one('DELETE FROM applications WHERE id = $1 RETURNING name, cv_file', [id(req)]);
  if (!row) throw notFound();
  if (row.cv_file) await removeFile(CV_DIR, row.cv_file);
  await audit(req, 'delete', 'application', id(req), `Deleted the application of ${row.name} and its CV`);
  res.json({ ok: true });
});
adminRoutes.use('/applications', apps);

/* ---------- blog and projects ---------- */
adminRoutes.use('/posts', requireAccess('posts'), crudRoutes({
  table: 'posts', entity: 'post', fields: POST_FIELDS, search: ['title', 'topic', 'excerpt'],
  order: 'coalesce(published_at, created_at::date) DESC, id DESC',
  publishCol: 'published_at', publishWhen: (d) => d.status === 'published',
  // a new guide goes live: prepare (never send) a newsletter draft for confirmed subscribers
  onPublish: (post, req) => newsletterDraft(post, req),
}));
adminRoutes.use('/projects', requireAccess('projects'), crudRoutes({
  table: 'projects', entity: 'project', fields: PROJECT_FIELDS, search: ['title', 'industry', 'summary'], order: 'sort ASC, id ASC',
}));

/* ---------- media library ---------- */
const media = Router();
media.use(requireAccess('media'));
media.get('/', async (req, res) => {
  const { page: p, size, offset } = page({ ...req.query, size: req.query.size || 48 });
  const total = Number((await db.one('SELECT count(*)::int AS n FROM media')).n);
  const rows = await db.rows('SELECT m.*, u.name AS uploaded_by_name FROM media m LEFT JOIN users u ON u.id = m.uploaded_by ORDER BY m.created_at DESC LIMIT $1 OFFSET $2', [size, offset]);
  res.json({ rows: rows.map((m) => ({ ...m, url: `/api/v1/media/${m.file}` })), total, page: p, size });
});
media.post('/', (req, res, next) => imageUpload(req, res, (err) => (err ? next(new HttpError(422, err.code === 'LIMIT_FILE_SIZE' ? 'Images must be under 8 MB' : 'Upload failed')) : next())), async (req, res) => {
  const f = await saveImage(req.file, { jpeg: req.query.format === 'jpeg' });
  const original = String(req.file.originalname || 'image').replace(/[^\w .()-]/g, '_').slice(0, 120);
  const row = await db.one('INSERT INTO media (file, original_name, mime, size, width, height, uploaded_by) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *',
    [f.file, original, f.mime, f.size, f.width, f.height, req.user.id]);
  await audit(req, 'create', 'media', row.id, `Uploaded ${original}`);
  res.status(201).json({ ...row, url: `/api/v1/media/${row.file}` });
});
media.delete('/:id', async (req, res) => {
  const row = await db.one('DELETE FROM media WHERE id = $1 RETURNING *', [id(req)]);
  if (!row) throw notFound();
  await removeFile(IMAGE_DIR, row.file);
  await audit(req, 'delete', 'media', row.id, `Deleted ${row.original_name}`);
  res.json({ ok: true });
});
adminRoutes.use('/media', media);

/* ---------- team members ---------- */
const users = Router();
users.use(requireAccess('users'));
// only a super admin may create, change or reset another super admin
const guardSuper = (req, role) => {
  if (role === 'super_admin' && req.user.role !== 'super_admin') throw new HttpError(403, 'Only a Super Admin can manage Super Admin accounts');
};
const activeSupers = async () => Number((await db.one("SELECT count(*)::int AS n FROM users WHERE role = 'super_admin' AND active")).n);

users.get('/', async (_req, res) => {
  const rows = await db.rows('SELECT * FROM users ORDER BY active DESC, name');
  res.json(rows.map(publicUser));
});
// short list for "assign to" menus; any signed-in person may read it
adminRoutes.get('/team', async (_req, res) => res.json(await db.rows('SELECT id, name, role FROM users WHERE active ORDER BY name')));

users.post('/', async (req, res) => {
  const d = clean(req.body, { name: { type: 'text', max: 80, required: true, min: 2 }, email: { type: 'email', required: true }, role: { type: 'enum', values: ROLES, required: true } });
  guardSuper(req, d.role);
  const rule = checkPasswordRules(req.body?.password, d.email);
  if (rule) throw bad(rule, { password: rule });
  if (await db.one('SELECT id FROM users WHERE email = $1', [d.email])) throw bad('Someone already uses this email', { email: 'Already in use' });
  const u = await db.one('INSERT INTO users (name, email, role, password_hash) VALUES ($1,$2,$3,$4) RETURNING *', [d.name, d.email, d.role, await hashPassword(req.body.password)]);
  await audit(req, 'create', 'user', u.id, `Added ${u.name} (${u.email}) as ${u.role}`);
  res.status(201).json(publicUser(u));
});

users.patch('/:id', async (req, res) => {
  const target = await db.one('SELECT * FROM users WHERE id = $1', [id(req)]);
  if (!target) throw notFound();
  guardSuper(req, target.role);
  const d = clean(req.body, { name: { type: 'text', max: 80, min: 2 }, role: { type: 'enum', values: ROLES }, active: { type: 'bool' } }, { partial: true });
  if (d.role) guardSuper(req, d.role);
  if (target.id === req.user.id && (d.active === false || (d.role && d.role !== target.role))) throw bad('You cannot switch off or change the role of your own account');
  if (target.role === 'super_admin' && target.active && (d.active === false || (d.role && d.role !== 'super_admin')) && (await activeSupers()) <= 1) throw bad('Keep at least one active Super Admin');
  const keys = Object.keys(d);
  if (!keys.length) throw bad('Nothing to change');
  const bump = d.active === false || (d.role && d.role !== target.role) ? ', token_version = token_version + 1' : '';
  const u = await db.one(`UPDATE users SET ${keys.map((k, i) => `${k} = $${i + 2}`).join(', ')}${bump}, updated_at = now() WHERE id = $1 RETURNING *`, [target.id, ...keys.map((k) => d[k])]);
  await audit(req, 'update', 'user', u.id, `${u.name}: ${keys.map((k) => `${k} → ${d[k]}`).join(', ')}`);
  res.json(publicUser(u));
});

// set a new password for someone who forgot theirs; signs them out everywhere
users.post('/:id/password', async (req, res) => {
  const target = await db.one('SELECT * FROM users WHERE id = $1', [id(req)]);
  if (!target) throw notFound();
  guardSuper(req, target.role);
  const rule = checkPasswordRules(req.body?.password, target.email);
  if (rule) throw bad(rule, { password: rule });
  await db.query('UPDATE users SET password_hash = $2, token_version = token_version + 1, failed_attempts = 0, locked_until = NULL, updated_at = now() WHERE id = $1', [target.id, await hashPassword(req.body.password)]);
  await audit(req, 'update', 'user', target.id, `Set a new password for ${target.name}`);
  res.json({ ok: true });
});
// someone lost their phone and their recovery codes: switch 2-step off so they can sign in and set it up again
users.post('/:id/2fa-reset', async (req, res) => {
  const target = await db.one('SELECT * FROM users WHERE id = $1', [id(req)]);
  if (!target) throw notFound();
  guardSuper(req, target.role);
  if (target.id === req.user.id) throw bad('Turn your own 2-step verification off in My account');
  await db.query("UPDATE users SET totp_enabled = FALSE, totp_secret = NULL, totp_last_step = NULL, recovery_codes = '[]', token_version = token_version + 1, updated_at = now() WHERE id = $1", [target.id]);
  await audit(req, 'update', 'user', target.id, `Reset 2-step verification for ${target.name}`);
  res.json({ ok: true });
});
adminRoutes.use('/users', users);

/* ---------- activity log ---------- */
adminRoutes.get('/audit', requireAccess('audit'), async (req, res) => {
  const { page: p, size, offset } = page(req.query);
  const where = [];
  const args = [];
  if (req.query.entity) { args.push(String(req.query.entity)); where.push(`entity = $${args.length}`); }
  if (Number(req.query.user)) { args.push(Number(req.query.user)); where.push(`user_id = $${args.length}`); }
  if (req.query.q) { args.push(`%${String(req.query.q).slice(0, 100)}%`); where.push(`summary ILIKE $${args.length}`); }
  const w = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const total = Number((await db.one(`SELECT count(*)::int AS n FROM audit_log ${w}`, args)).n);
  const rows = await db.rows(`SELECT * FROM audit_log ${w} ORDER BY created_at DESC LIMIT $${args.length + 1} OFFSET $${args.length + 2}`, [...args, size, offset]);
  res.json({ rows, total, page: p, size });
});

adminRoutes.use('/settings', settingsRoutes);
adminRoutes.use(suiteAdmin); // CSV exports, /social, /campaign-links, /reports/growth, /uptime, /digest (before /clients/:id)
adminRoutes.use(growthAdmin); // /landing, /events, /estimates, /lead-sources, /clients/:id/referrals
adminRoutes.use(clientRoutes); // /clients, /quotes, /invoices
adminRoutes.use('/bookings', bookingAdmin);
adminRoutes.use('/hiring', hiringRoutes);
adminRoutes.use('/reviews', reviewRoutes);
adminRoutes.use(insightsAdmin); // /analytics, /seo
adminRoutes.use('/marketing', marketingRoutes);
adminRoutes.use('/whatsapp', whatsappRoutes);
adminRoutes.use('/partners', partnersAdmin); // commission-based marketers
