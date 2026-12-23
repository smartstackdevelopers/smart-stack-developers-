/* Hiring tools on top of applications: interviews, emails to candidates and offer letters.
   Also client reviews (invite, approve). */
import { Router } from 'express';
import { db } from '../db.js';
import { audit } from '../audit.js';
import { requireAccess } from '../auth.js';
import { sendMail } from '../mailer.js';
import { bad, clean, HttpError, notFound, page } from '../util.js';
import { getSettings } from './settings.js';
import { docUrl, token } from './clients.js';

const id = (req) => Number(req.params.id) || 0;
const note = (req, text) => ({ at: new Date().toISOString(), by: req.user.name, text: String(text).slice(0, 2000) });
const mailError = (e) => new HttpError(409, e.status === 409 ? 'Email sending is not set up yet (Settings → Email sending). Copy the text and send it yourself.'
  : `Could not send it (${String(e.response || e.message).slice(0, 120)}).`);
const addNote = (req, appId, text) => db.query('UPDATE applications SET notes = notes || $2::jsonb, updated_at = now() WHERE id = $1', [appId, JSON.stringify([note(req, text)])]);

export const hiringRoutes = Router();
const h = Router();
h.use(requireAccess('applications'));

/* ---------- interviews ---------- */
const INTERVIEW_FIELDS = {
  starts_at: { type: 'text', max: 40, required: true }, minutes: { type: 'int', min: 10, max: 480, default: 45 },
  kind: { type: 'enum', values: ['video', 'phone', 'onsite'] }, location: { type: 'text', max: 300 }, interviewers: { type: 'text', max: 300 },
  status: { type: 'enum', values: ['scheduled', 'done', 'cancelled', 'no_show'] }, feedback: { type: 'long', max: 6000 },
};
const when = (s) => {
  const t = new Date(s);
  if (Number.isNaN(t.getTime())) throw bad('Pick a date and time', { starts_at: 'Pick a date and time' });
  return t;
};
h.get('/interviews', async (req, res) => {
  const past = req.query.when === 'past';
  const rows = await db.rows(`SELECT i.*, a.name, a.email, a.job_title FROM interviews i JOIN applications a ON a.id = i.application_id
    WHERE ${past ? 'i.starts_at < now()' : "i.starts_at >= now() - interval '2 hours' AND i.status = 'scheduled'"} ORDER BY i.starts_at ${past ? 'DESC' : 'ASC'} LIMIT 100`);
  res.json(rows);
});
h.get('/applications/:id/hiring', async (req, res) => {
  const [interviews, offers] = await Promise.all([
    db.rows('SELECT * FROM interviews WHERE application_id = $1 ORDER BY starts_at DESC', [id(req)]),
    db.rows('SELECT * FROM offers WHERE application_id = $1 ORDER BY id DESC', [id(req)]),
  ]);
  res.json({ interviews, offers: offers.map((o) => ({ ...o, url: docUrl('offer', o.token), token: undefined })) });
});
h.post('/applications/:id/interviews', async (req, res) => {
  const d = clean(req.body, INTERVIEW_FIELDS);
  const a = await db.one('SELECT id, name, stage FROM applications WHERE id = $1', [id(req)]);
  if (!a) throw notFound();
  const i = await db.one('INSERT INTO interviews (application_id, starts_at, minutes, kind, location, interviewers, created_by) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *',
    [a.id, when(d.starts_at), d.minutes, d.kind, d.location, d.interviewers, req.user.id]);
  if (['new', 'screening'].includes(a.stage)) await db.query("UPDATE applications SET stage = 'interview', updated_at = now() WHERE id = $1", [a.id]);
  await audit(req, 'create', 'application', a.id, `Scheduled a ${d.kind} interview with ${a.name}`);
  res.status(201).json(i);
});
h.put('/interviews/:id', async (req, res) => {
  const d = clean(req.body, INTERVIEW_FIELDS);
  const i = await db.one('UPDATE interviews SET starts_at = $2, minutes = $3, kind = $4, location = $5, interviewers = $6, status = $7, feedback = $8 WHERE id = $1 RETURNING *',
    [id(req), when(d.starts_at), d.minutes, d.kind, d.location, d.interviewers, d.status, d.feedback]);
  if (!i) throw notFound();
  await audit(req, 'update', 'application', i.application_id, `Updated an interview (${d.status})`);
  res.json(i);
});
h.delete('/interviews/:id', async (req, res) => {
  const i = await db.one('DELETE FROM interviews WHERE id = $1 RETURNING application_id', [id(req)]);
  if (!i) throw notFound();
  await audit(req, 'delete', 'application', i.application_id, 'Deleted an interview');
  res.json({ ok: true });
});

/* ---------- email a candidate (the text is written or edited in the admin) ---------- */
h.post('/applications/:id/email', async (req, res) => {
  const d = clean(req.body, { subject: { type: 'text', max: 200, required: true }, text: { type: 'long', max: 8000, required: true, min: 10 } });
  const a = await db.one('SELECT id, name, email FROM applications WHERE id = $1', [id(req)]);
  if (!a) throw notFound();
  try { await sendMail({ to: a.email, subject: d.subject, text: d.text }); } catch (e) { throw mailError(e); }
  await addNote(req, a.id, `Emailed: "${d.subject}"\n\n${d.text}`);
  await audit(req, 'update', 'application', a.id, `Emailed ${a.name}: ${d.subject}`);
  res.json(await db.one('SELECT * FROM applications WHERE id = $1', [a.id]));
});

/* ---------- offer letters ---------- */
const OFFER_FIELDS = {
  role: { type: 'text', max: 120, required: true }, salary: { type: 'text', max: 120 }, start_date: { type: 'date' },
  employment_type: { type: 'text', max: 60, default: 'Full-time' }, location: { type: 'text', max: 200 }, hours: { type: 'text', max: 200 },
  probation: { type: 'text', max: 200 }, benefits: { type: 'long', max: 2000 }, extra: { type: 'long', max: 4000 }, respond_by: { type: 'date' },
};
const offerOut = (o) => ({ ...o, url: docUrl('offer', o.token), token: undefined });
h.post('/applications/:id/offers', async (req, res) => {
  const d = clean(req.body, OFFER_FIELDS);
  const a = await db.one('SELECT id, name FROM applications WHERE id = $1', [id(req)]);
  if (!a) throw notFound();
  const o = await db.one(`INSERT INTO offers (application_id, role, salary, start_date, employment_type, location, hours, probation, benefits, extra, respond_by, token, created_by)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) RETURNING *`,
  [a.id, d.role, d.salary, d.start_date, d.employment_type, d.location, d.hours, d.probation, d.benefits, d.extra, d.respond_by, token(), req.user.id]);
  await audit(req, 'create', 'application', a.id, `Drafted an offer for ${a.name} (${d.role})`);
  res.status(201).json(offerOut(o));
});
h.put('/offers/:id', async (req, res) => {
  const d = clean(req.body, OFFER_FIELDS);
  const o = await db.one(`UPDATE offers SET role = $2, salary = $3, start_date = $4, employment_type = $5, location = $6, hours = $7, probation = $8, benefits = $9, extra = $10, respond_by = $11, updated_at = now()
    WHERE id = $1 AND status = 'draft' RETURNING *`, [id(req), d.role, d.salary, d.start_date, d.employment_type, d.location, d.hours, d.probation, d.benefits, d.extra, d.respond_by]);
  if (!o) throw bad('Only a draft offer can be changed');
  res.json(offerOut(o));
});
h.post('/offers/:id/send', async (req, res) => {
  const o = await db.one('SELECT o.*, a.name, a.email FROM offers o JOIN applications a ON a.id = o.application_id WHERE o.id = $1', [id(req)]);
  if (!o) throw notFound();
  if (['accepted', 'declined'].includes(o.status)) throw bad('This offer has already been answered');
  if (req.body?.email) {
    const s = await getSettings();
    try {
      await sendMail({ to: o.email, subject: `Your offer from ${s.company.name}: ${o.role}`, text: `Dear ${o.name.split(/\s+/)[0]},\n\nWe are delighted to offer you the role of ${o.role}. Your offer letter is here:\n${docUrl('offer', o.token)}\n\nYou can accept or decline on that page, or reply to this email with any questions.\n\nKind regards,\n${s.company.name}\n` });
    } catch (e) { throw mailError(e); }
  }
  const r = await db.one("UPDATE offers SET status = 'sent', sent_at = coalesce(sent_at, now()), updated_at = now() WHERE id = $1 RETURNING *", [o.id]);
  await db.query("UPDATE applications SET stage = 'offer', updated_at = now() WHERE id = $1 AND stage IN ('new', 'screening', 'interview')", [o.application_id]);
  await addNote(req, o.application_id, `Offer for ${o.role} ${req.body?.email ? 'emailed' : 'marked as sent'}`);
  await audit(req, 'update', 'application', o.application_id, `Sent the offer for ${o.role} to ${o.name}`);
  res.json(offerOut(r));
});
h.delete('/offers/:id', async (req, res) => {
  const o = await db.one("DELETE FROM offers WHERE id = $1 AND status = 'draft' RETURNING application_id", [id(req)]);
  if (!o) throw bad('Only a draft offer can be deleted');
  res.json({ ok: true });
});
hiringRoutes.use(h);

/* ---------- client reviews ---------- */
export const reviewRoutes = Router();
reviewRoutes.use(requireAccess('reviews'));
const reviewOut = (r) => ({ ...r, url: docUrl('review', r.token), token: undefined });
reviewRoutes.get('/', async (req, res) => {
  const { page: p, size, offset } = page(req.query);
  const args = []; let w = '';
  if (['invited', 'pending', 'approved', 'rejected'].includes(req.query.status)) { args.push(req.query.status); w = 'WHERE r.status = $1'; }
  const total = Number((await db.one(`SELECT count(*)::int AS n FROM reviews r ${w}`, args)).n);
  const rows = await db.rows(`SELECT r.*, c.name AS client_name FROM reviews r LEFT JOIN clients c ON c.id = r.client_id ${w} ORDER BY coalesce(r.submitted_at, r.created_at) DESC LIMIT $${args.length + 1} OFFSET $${args.length + 2}`, [...args, size, offset]);
  const counts = await db.rows('SELECT status, count(*)::int AS n FROM reviews GROUP BY status');
  res.json({ rows: rows.map(reviewOut), total, page: p, size, counts });
});
reviewRoutes.post('/', async (req, res) => {
  const d = clean(req.body, { client_id: { type: 'int', min: 1 }, invited_name: { type: 'text', max: 100, required: true }, email: { type: 'email' } });
  let company = '';
  if (d.client_id) {
    const c = await db.one('SELECT company FROM clients WHERE id = $1', [d.client_id]);
    if (!c) throw bad('Unknown client');
    company = c.company;
  }
  const r = await db.one('INSERT INTO reviews (client_id, invited_name, name, company, token, created_by) VALUES ($1,$2,$2,$3,$4,$5) RETURNING *', [d.client_id, d.invited_name, company, token(), req.user.id]);
  await audit(req, 'create', 'review', r.id, `Invited ${d.invited_name} to leave a review`);
  let emailed = false;
  if (d.email) {
    const s = await getSettings();
    try {
      await sendMail({ to: d.email, subject: `Would you share a few words about working with ${s.company.name}?`, text: `Hello ${d.invited_name.split(/\s+/)[0]},\n\nThank you for working with us. If you have two minutes, we would be grateful for an honest review:\n${docUrl('review', r.token)}\n\nYou choose whether we may show it on our website.\n\nThank you,\n${s.company.name}\n` });
      emailed = true;
    } catch (e) { if (e.status !== 409) console.error('[reviews] invite email failed:', e.message); }
  }
  res.status(201).json({ ...reviewOut(r), emailed });
});
reviewRoutes.patch('/:id', async (req, res) => {
  const d = clean(req.body, { status: { type: 'enum', values: ['approved', 'rejected', 'pending'], required: true } });
  const old = await db.one('SELECT * FROM reviews WHERE id = $1', [id(req)]);
  if (!old) throw notFound();
  if (old.status === 'invited') throw bad('This person has not sent their review yet');
  if (d.status === 'approved' && !old.consent) throw bad('They did not agree to it being shown publicly, so it cannot be approved for the website');
  const r = await db.one('UPDATE reviews SET status = $2, updated_at = now() WHERE id = $1 RETURNING *', [old.id, d.status]);
  await audit(req, 'update', 'review', r.id, `Review from ${r.name} ${d.status}`);
  res.json(reviewOut(r));
});
reviewRoutes.delete('/:id', async (req, res) => {
  const r = await db.one('DELETE FROM reviews WHERE id = $1 RETURNING name, invited_name', [id(req)]);
  if (!r) throw notFound();
  await audit(req, 'delete', 'review', id(req), `Deleted the review from ${r.name || r.invited_name}`);
  res.json({ ok: true });
});
