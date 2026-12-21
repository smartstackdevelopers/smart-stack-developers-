/* What the website reads (published content only) and the two public forms. */
import { Router } from 'express';
import { join } from 'node:path';
import { db } from '../db.js';
import { audit } from '../audit.js';
import { jobCard, jobFull, postCard, postFull, projectCard, projectFull } from '../content.js';
import { cvUpload, IMAGE_DIR, saveCv } from '../uploads.js';
import { clean, clientIp, HttpError, limiter, notFound } from '../util.js';
import { getSettings } from './settings.js';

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
  res.json({ company: s.company, careers: { open: s.careers.open, intro: s.careers.intro } });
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
  });
  const r = await db.one(
    'INSERT INTO enquiries (name, email, phone, service, budget, message, nda, page, ip) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id',
    [d.name, d.email, d.phone, d.service, d.budget, d.message, d.nda, d.page, ip],
  );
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
});

/* ---------- uploaded images ---------- */
export const mediaRoutes = Router();
mediaRoutes.get('/:file', (req, res, next) => {
  const f = req.params.file;
  if (!/^[a-z0-9]+-[a-f0-9]{12}\.webp$/.test(f)) return next(notFound());
  res.set('Cache-Control', 'public, max-age=31536000, immutable');
  res.set('Content-Security-Policy', "default-src 'none'");
  res.sendFile(join(IMAGE_DIR, f), (err) => err && next(notFound()));
});
