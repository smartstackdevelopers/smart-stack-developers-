/* WhatsApp by hand (admin → Marketing → WhatsApp). The team picks a template and presses Send
   for each person: WhatsApp opens with the message filled in, and the press is logged here.
   Only people who agreed to WhatsApp messages are listed as sendable. */
import { Router } from 'express';
import { db } from '../db.js';
import { audit } from '../audit.js';
import { requireAccess } from '../auth.js';
import { waNumber } from '../whatsapp.js';
import { bad, clean, HttpError, notFound, page } from '../util.js';

export const whatsappRoutes = Router();
whatsappRoutes.use(requireAccess('marketing'));
const id = (req) => Number(req.params.id) || 0;

/* ---------- people ---------- */
whatsappRoutes.get('/contacts', async (req, res) => {
  const { page: p, size, offset } = page(req.query);
  const where = []; const args = [];
  if (['opted_in', 'opted_out'].includes(req.query.status)) { args.push(req.query.status); where.push(`status = $${args.length}`); }
  if (req.query.q) { args.push(`%${String(req.query.q).slice(0, 80)}%`); where.push(`(name ILIKE $${args.length} OR company ILIKE $${args.length} OR phone LIKE $${args.length} OR email ILIKE $${args.length})`); }
  const w = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const total = Number((await db.one(`SELECT count(*)::int AS n FROM wa_contacts ${w}`, args)).n);
  const rows = await db.rows(`SELECT * FROM wa_contacts ${w} ORDER BY (last_sent_at IS NOT NULL), last_sent_at, created_at DESC LIMIT $${args.length + 1} OFFSET $${args.length + 2}`, [...args, size, offset]);
  const counts = await db.one(`SELECT count(*) FILTER (WHERE status = 'opted_in')::int AS opted_in, count(*) FILTER (WHERE status = 'opted_out')::int AS opted_out,
    (SELECT count(*)::int FROM wa_messages WHERE created_at > date_trunc('day', now() AT TIME ZONE 'Europe/London') AT TIME ZONE 'Europe/London') AS sent_today FROM wa_contacts`);
  res.json({ rows, total, page: p, size, counts });
});

const PERSON = {
  name: { type: 'text', max: 100 }, company: { type: 'text', max: 120 }, email: { type: 'email' }, notes: { type: 'long', max: 2000 },
  tags: { type: 'list', maxItems: 10, itemMax: 40 },
};
whatsappRoutes.post('/contacts', async (req, res) => {
  const d = clean(req.body, { ...PERSON, phone: { type: 'text', max: 40, required: true }, consent: { type: 'text', min: 5, max: 300, required: true } });
  const phone = waNumber(d.phone);
  if (!phone) throw bad('Please check the number', { phone: 'Type it with the country code, e.g. +44 7700 900123' });
  try {
    const c = await db.one('INSERT INTO wa_contacts (phone, name, company, email, tags, notes, consent, created_by) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *',
      [phone, d.name, d.company, d.email || '', JSON.stringify(d.tags || []), d.notes, d.consent, req.user.id]);
    await audit(req, 'create', 'wa_contact', c.id, `Added ${d.name || phone} to the WhatsApp list`);
    res.status(201).json(c);
  } catch (e) {
    if (e.code === '23505') throw new HttpError(409, 'This number is already on the list', { phone: 'Already on the list' });
    throw e;
  }
});
whatsappRoutes.put('/contacts/:id', async (req, res) => {
  const d = clean(req.body, { ...PERSON, consent: { type: 'text', max: 300 } });
  const c = await db.one(`UPDATE wa_contacts SET name = $2, company = $3, email = $4, tags = $5, notes = $6, consent = coalesce(nullif($7, ''), consent), updated_at = now()
    WHERE id = $1 RETURNING *`, [id(req), d.name, d.company, d.email || '', JSON.stringify(d.tags || []), d.notes, d.consent || '']);
  if (!c) throw notFound();
  res.json(c);
});
// they said stop (or agreed again, which needs a note of how)
whatsappRoutes.post('/contacts/:id/status', async (req, res) => {
  const d = clean(req.body, { status: { type: 'enum', values: ['opted_in', 'opted_out'], required: true }, consent: { type: 'text', max: 300 } });
  if (d.status === 'opted_in' && (d.consent || '').length < 5) throw bad('Say how they agreed again', { consent: 'e.g. Asked us on WhatsApp on 3 Jan to send updates' });
  const c = d.status === 'opted_out'
    ? await db.one("UPDATE wa_contacts SET status = 'opted_out', opted_out_at = now(), updated_at = now() WHERE id = $1 RETURNING *", [id(req)])
    : await db.one("UPDATE wa_contacts SET status = 'opted_in', opted_out_at = NULL, consent = $2, consent_at = now(), updated_at = now() WHERE id = $1 RETURNING *", [id(req), d.consent]);
  if (!c) throw notFound();
  await audit(req, 'update', 'wa_contact', c.id, `${c.name || c.phone} ${d.status === 'opted_out' ? 'asked not to get WhatsApp messages' : 'agreed to WhatsApp messages again'}`);
  res.json(c);
});
whatsappRoutes.post('/contacts/:id/replied', async (req, res) => {
  const c = await db.one('UPDATE wa_contacts SET replied_at = now(), updated_at = now() WHERE id = $1 RETURNING *', [id(req)]);
  if (!c) throw notFound();
  res.json(c);
});
whatsappRoutes.delete('/contacts/:id', async (req, res) => {
  const c = await db.one('DELETE FROM wa_contacts WHERE id = $1 RETURNING id, name, phone', [id(req)]);
  if (!c) throw notFound();
  await audit(req, 'delete', 'wa_contact', c.id, `Removed ${c.name || c.phone} from the WhatsApp list`);
  res.status(204).end();
});

// the team pressed Send: WhatsApp opened with this text (the browser opens it; we only keep the record)
whatsappRoutes.post('/contacts/:id/sent', async (req, res) => {
  const d = clean(req.body, { body: { type: 'long', min: 1, max: 4000, required: true }, template_id: { type: 'int', min: 1 } });
  const c = await db.one('SELECT * FROM wa_contacts WHERE id = $1', [id(req)]);
  if (!c) throw notFound();
  if (c.status !== 'opted_in') throw new HttpError(422, 'This person asked not to get WhatsApp messages');
  await db.query('INSERT INTO wa_messages (contact_id, phone, body, template_id, user_id) VALUES ($1, $2, $3, $4, $5)', [c.id, c.phone, d.body, d.template_id || null, req.user.id]);
  res.json(await db.one('UPDATE wa_contacts SET last_sent_at = now(), updated_at = now() WHERE id = $1 RETURNING *', [c.id]));
});

whatsappRoutes.get('/messages', async (req, res) => {
  const { page: p, size, offset } = page(req.query);
  const total = Number((await db.one('SELECT count(*)::int AS n FROM wa_messages')).n);
  const rows = await db.rows(`SELECT m.id, m.kind, m.phone, m.body, m.created_at, c.name, b.name AS booking_name, u.name AS sent_by
    FROM wa_messages m LEFT JOIN wa_contacts c ON c.id = m.contact_id LEFT JOIN bookings b ON b.id = m.booking_id LEFT JOIN users u ON u.id = m.user_id
    ORDER BY m.created_at DESC LIMIT $1 OFFSET $2`, [size, offset]);
  res.json({ rows, total, page: p, size });
});

/* ---------- templates ---------- */
const TPL = { name: { type: 'text', min: 2, max: 80, required: true }, body: { type: 'long', min: 5, max: 4000, required: true } };
whatsappRoutes.get('/templates', async (_req, res) => res.json(await db.rows('SELECT * FROM wa_templates ORDER BY name')));
whatsappRoutes.post('/templates', async (req, res) => {
  const d = clean(req.body, TPL);
  res.status(201).json(await db.one('INSERT INTO wa_templates (name, body) VALUES ($1, $2) RETURNING *', [d.name, d.body]));
});
whatsappRoutes.put('/templates/:id', async (req, res) => {
  const d = clean(req.body, TPL);
  const t = await db.one('UPDATE wa_templates SET name = $2, body = $3, updated_at = now() WHERE id = $1 RETURNING *', [id(req), d.name, d.body]);
  if (!t) throw notFound();
  res.json(t);
});
whatsappRoutes.delete('/templates/:id', async (req, res) => {
  if (!(await db.one('DELETE FROM wa_templates WHERE id = $1 RETURNING id', [id(req)]))) throw notFound();
  res.status(204).end();
});
