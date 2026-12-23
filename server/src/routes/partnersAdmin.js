/* Admin side of the marketers programme (/api/v1/admin/partners). Applications, leads,
   services, resources and tickets: Super Admin, Admin and Sales. Projects, client payments,
   commissions, payouts, reports and the fraud log: Super Admin and Admin only. */
import { Router } from 'express';
import { db } from '../db.js';
import { audit } from '../audit.js';
import { requireAccess } from '../auth.js';
import { can } from '../roles.js';
import { sendMail } from '../mailer.js';
import { config } from '../config.js';
import { bad, clean, HttpError, notFound, page } from '../util.js';
import { getSettings } from './settings.js';
import { publicMarketer, referralLink } from './partner.js';
import {
  activity, balances, CURRENCIES, effectiveRate, filesOf, findDuplicates, LEAD_LABELS, LEAD_STATUSES, leadKeys, notify, OPEN_LEAD,
  partnerUpload, PROJECT_STATUSES, RESOURCE_CATEGORIES, saveFile, sendCsv, sendFile, verifyPayment, insertNumbered, PARTNER_FILE_DIR,
} from '../partners.js';
import { removeFile } from '../uploads.js';

export const partnersAdmin = Router();
const staff = requireAccess('partners');
const finance = requireAccess('partner_finance');
const id = (req) => Number(req.params.id) || 0;
const isFinance = (req) => can(req.user.role, 'partner_finance');
const fmt = (n, cur) => `${cur} ${Number(n).toFixed(2)}`;

/* ---------- overview ---------- */
partnersAdmin.get('/overview', staff, async (req, res) => {
  const n = async (sql, a = []) => Number((await db.one(sql, a)).n);
  const [ms, ls, months, top] = await Promise.all([
    db.rows('SELECT status, count(*)::int AS n FROM marketers GROUP BY status'),
    db.rows('SELECT status, count(*)::int AS n FROM partner_leads GROUP BY status'),
    db.rows(`SELECT to_char(m, 'YYYY-MM') AS month,
        (SELECT count(*)::int FROM partner_leads l WHERE l.created_at >= m AND l.created_at < m + interval '1 month') AS leads,
        (SELECT count(*)::int FROM partner_projects p WHERE p.created_at >= m AND p.created_at < m + interval '1 month') AS won
      FROM generate_series(date_trunc('month', now()) - interval '11 months', date_trunc('month', now()), interval '1 month') m ORDER BY m`),
    db.rows(`SELECT m.id, m.code, m.name, m.country, count(l.id)::int AS leads, count(l.id) FILTER (WHERE l.status = 'won')::int AS won
      FROM marketers m LEFT JOIN partner_leads l ON l.marketer_id = m.id WHERE m.status = 'approved' GROUP BY m.id ORDER BY won DESC, leads DESC LIMIT 8`),
  ]);
  const todo = {
    applications: await n("SELECT count(*)::int AS n FROM marketers WHERE status = 'pending'"),
    review: await n("SELECT count(*)::int AS n FROM partner_leads WHERE status IN ('new', 'under_review')"),
    duplicates: await n("SELECT count(*)::int AS n FROM partner_leads WHERE duplicate_of IS NOT NULL AND status = 'under_review'"),
    followups: await n(`SELECT count(*)::int AS n FROM partner_leads WHERE follow_up_on <= CURRENT_DATE AND status = ANY('{${OPEN_LEAD.join(',')}}')`),
    meetings: await n("SELECT count(*)::int AS n FROM partner_leads WHERE meeting_at BETWEEN now() AND now() + interval '2 days'"),
    tickets: await n("SELECT count(*)::int AS n FROM partner_tickets WHERE status = 'open'"),
  };
  let money = null;
  if (isFinance(req)) {
    Object.assign(todo, {
      commissions: await n("SELECT count(*)::int AS n FROM partner_commissions WHERE status = 'pending'"),
      payouts: await n("SELECT count(*)::int AS n FROM partner_payouts WHERE status IN ('requested', 'approved')"),
      flags: await n('SELECT count(*)::int AS n FROM partner_activity WHERE flag AND NOT reviewed'),
    });
    money = await db.rows(`SELECT c.currency,
        coalesce((SELECT sum(p.contract_value) FROM partner_projects p WHERE p.currency = c.currency AND p.status <> 'cancelled'), 0) AS contracts,
        coalesce((SELECT sum(y.amount) FROM partner_payments y JOIN partner_projects p ON p.id = y.project_id WHERE y.verified AND p.currency = c.currency), 0) AS received,
        coalesce(sum(k.amount) FILTER (WHERE k.status = 'pending'), 0) AS pending, coalesce(sum(k.amount) FILTER (WHERE k.status = 'approved'), 0) AS approved,
        coalesce(sum(k.amount) FILTER (WHERE k.status = 'paid'), 0) AS paid
      FROM (SELECT unnest(ARRAY['GBP', 'USD', 'EUR']) AS currency) c LEFT JOIN partner_commissions k ON k.currency = c.currency GROUP BY c.currency`);
    money = money.filter((r) => Number(r.contracts) || Number(r.received) || Number(r.pending) || Number(r.approved) || Number(r.paid)).map((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, k === 'currency' ? v : Number(v)])));
  }
  res.json({ marketers: Object.fromEntries(ms.map((r) => [r.status, r.n])), leads: Object.fromEntries(ls.map((r) => [r.status, r.n])), months, top, todo, money });
});

/* ---------- marketers and applications ---------- */
partnersAdmin.get('/marketers', staff, async (req, res) => {
  const { page: p, size, offset } = page(req.query);
  const args = []; const w = [];
  if (req.query.status === 'applications') w.push("m.status IN ('pending', 'info_requested')");
  else if (['pending', 'info_requested', 'approved', 'rejected', 'suspended'].includes(req.query.status)) { args.push(req.query.status); w.push(`m.status = $${args.length}`); }
  if (req.query.q) { args.push(`%${String(req.query.q).slice(0, 60)}%`); w.push(`(m.name ILIKE $${args.length} OR m.email ILIKE $${args.length} OR m.code ILIKE $${args.length} OR m.app_no ILIKE $${args.length})`); }
  if (req.query.country) { args.push(String(req.query.country)); w.push(`m.country = $${args.length}`); }
  const where = w.length ? `WHERE ${w.join(' AND ')}` : '';
  const total = Number((await db.one(`SELECT count(*)::int AS n FROM marketers m ${where}`, args)).n);
  const rows = await db.rows(`SELECT m.id, m.app_no, m.code, m.status, m.name, m.email, m.phone, m.country, m.city, m.channels, m.created_at, m.last_login_at, m.reviewed_at,
      (SELECT count(*)::int FROM partner_leads l WHERE l.marketer_id = m.id) AS leads,
      (SELECT count(*)::int FROM partner_leads l WHERE l.marketer_id = m.id AND l.status = 'won') AS won
    FROM marketers m ${where} ORDER BY m.created_at DESC LIMIT ${size} OFFSET ${offset}`, args);
  const countries = await db.rows("SELECT country, count(*)::int AS n FROM marketers WHERE country <> '' GROUP BY country ORDER BY 2 DESC");
  res.json({ rows, total, page: p, size, countries });
});
partnersAdmin.get('/marketers/:id', staff, async (req, res) => {
  const m = await db.one('SELECT m.*, u.name AS reviewer FROM marketers m LEFT JOIN users u ON u.id = m.reviewed_by WHERE m.id = $1', [id(req)]);
  if (!m) throw notFound();
  const [leads, acts] = await Promise.all([
    db.rows('SELECT id, lead_no, client_name, company, status, created_at FROM partner_leads WHERE marketer_id = $1 ORDER BY created_at DESC LIMIT 25', [m.id]),
    db.rows('SELECT action, summary, flag, ip, created_at FROM partner_activity WHERE marketer_id = $1 ORDER BY created_at DESC LIMIT 25', [m.id]),
  ]);
  const s = await getSettings();
  res.json({
    ...publicMarketer(m), adminNotes: m.admin_notes, reviewer: m.reviewer, reviewedAt: m.reviewed_at, signupIp: m.signup_ip, termsAt: m.terms_at,
    rateType: m.rate_type, rate: m.rate == null ? null : Number(m.rate), defaultRate: { rate_type: s.partners.defaultType, rate: s.partners.defaultRate },
    leads, activity: acts, balances: isFinance(req) ? await balances(m.id) : null,
  });
});
const DECISIONS = {
  approve: { from: ['pending', 'info_requested'], to: 'approved' },
  reject: { from: ['pending', 'info_requested'], to: 'rejected', note: true },
  request_info: { from: ['pending'], to: 'info_requested', note: true },
  suspend: { from: ['approved'], to: 'suspended', note: true },
  reactivate: { from: ['suspended'], to: 'approved' },
};
partnersAdmin.post('/marketers/:id/decision', staff, async (req, res) => {
  const d = clean(req.body, { action: { type: 'enum', values: Object.keys(DECISIONS), required: true }, note: { type: 'long', max: 2000 } });
  const rule = DECISIONS[d.action];
  if (['suspend', 'reactivate'].includes(d.action) && !isFinance(req)) throw new HttpError(403, 'Only an admin can suspend or reactivate a marketer');
  if (rule.note && d.note.trim().length < 5) throw bad('Write a short reason; the marketer sees it', { note: 'Required' });
  const m = await db.one('SELECT * FROM marketers WHERE id = $1', [id(req)]);
  if (!m) throw notFound();
  if (!rule.from.includes(m.status)) throw bad(`This cannot be done while the marketer is ${m.status.replace('_', ' ')}`);
  const u = await db.one(`UPDATE marketers SET status = $2, review_note = $3, reviewed_by = $4, reviewed_at = now(), updated_at = now(),
      code = CASE WHEN $2 = 'approved' AND code IS NULL THEN 'MK' || (1000 + id)::text ELSE code END,
      token_version = CASE WHEN $2 IN ('suspended', 'rejected') THEN token_version + 1 ELSE token_version END
    WHERE id = $1 AND status = $5 RETURNING *`, [m.id, rule.to, d.note.trim(), req.user.id, m.status]);
  if (!u) throw new HttpError(409, 'Someone else changed this marketer. Reload and try again.');
  await audit(req, d.action, 'marketer', m.id, `${d.action.replace('_', ' ')}: ${m.name} (${m.app_no})${d.note ? ` - ${d.note.slice(0, 200)}` : ''}`);
  await activity(req, m.id, `admin_${d.action}`, `${req.user.name}: ${d.action.replace('_', ' ')}${d.note ? ` - ${d.note.slice(0, 200)}` : ''}`);
  const s = await getSettings();
  const first = m.name.split(' ')[0];
  const mail = {
    approve: [`Welcome to the ${s.company.name} partner programme`, `Your application ${m.app_no} is approved. Your marketer ID is ${u.code}.\n\nSign in at ${config.siteUrl}/partner to register leads, find marketing materials and follow your commission.\n\nYour referral link: ${referralLink(u.code)}`],
    reject: [`Your application ${m.app_no}`, `Thank you for applying. We are not able to approve your application at this time.\n\nReason: ${d.note}`],
    request_info: [`More information needed for ${m.app_no}`, `Before we can decide, please add the following to your application:\n\n${d.note}\n\nSign in at ${config.siteUrl}/partner to update it.`],
    suspend: ['Your marketer account is suspended', `Reason: ${d.note}\n\nReply to this email if you think this is a mistake.`],
    reactivate: ['Your marketer account is active again', `You can sign in again at ${config.siteUrl}/partner.`],
  }[d.action];
  sendMail({ to: m.email, subject: mail[0], text: `Hello ${first},\n\n${mail[1]}\n\n${s.company.name}\n` }).catch(() => null);
  if (d.action === 'approve' || d.action === 'reactivate') await notify(u.id, d.action === 'approve' ? 'Your application is approved' : 'Your account is active again', d.action === 'approve' ? `Your marketer ID is ${u.code}.` : '', '/', { email: false });
  res.json({ id: u.id, status: u.status, code: u.code });
});
partnersAdmin.put('/marketers/:id', staff, async (req, res) => {
  const d = clean(req.body, { admin_notes: { type: 'long', max: 5000 } });
  const m = await db.one('UPDATE marketers SET admin_notes = $2, updated_at = now() WHERE id = $1 RETURNING id', [id(req), d.admin_notes]);
  if (!m) throw notFound();
  res.json({ ok: true });
});
partnersAdmin.put('/marketers/:id/rate', finance, async (req, res) => {
  const d = clean(req.body, { rate_type: { type: 'text', max: 10 }, rate: { type: 'text', max: 20 } });
  const type = d.rate_type || null;
  const rate = type ? Number(d.rate) : null;
  if (type && !['percent', 'fixed'].includes(type)) throw bad('Choose percentage or fixed');
  if (type && (!(rate >= 0) || (type === 'percent' && rate > 100) || rate > 1000000)) throw bad('Check the rate', { rate: type === 'percent' ? '0 to 100' : 'An amount' });
  const before = await db.one('SELECT name, rate_type, rate FROM marketers WHERE id = $1', [id(req)]);
  if (!before) throw notFound();
  await db.query('UPDATE marketers SET rate_type = $2, rate = $3, updated_at = now() WHERE id = $1', [id(req), type, rate]);
  await audit(req, 'update', 'marketer', id(req), `Commission rate of ${before.name}: ${before.rate_type ? `${before.rate_type} ${Number(before.rate)}` : 'standard'} → ${type ? `${type} ${rate}` : 'standard'}`);
  res.json({ ok: true });
});
partnersAdmin.get('/marketers.csv', staff, async (req, res) => {
  const rows = await db.rows(`SELECT m.*, (SELECT count(*)::int FROM partner_leads l WHERE l.marketer_id = m.id) AS leads,
    (SELECT count(*)::int FROM partner_leads l WHERE l.marketer_id = m.id AND l.status = 'won') AS won FROM marketers m ORDER BY m.created_at DESC`);
  await audit(req, 'export', 'marketer', null, `Exported ${rows.length} marketers`);
  sendCsv(res, 'marketers', ['Application', 'Marketer ID', 'Status', 'Name', 'Email', 'Phone', 'WhatsApp', 'Country', 'City', 'Channels', 'Leads', 'Won', 'Applied', 'Last sign-in'],
    rows.map((m) => [m.app_no, m.code || '', m.status, m.name, m.email, m.phone, m.whatsapp, m.country, m.city, (m.channels || []).join('; '), m.leads, m.won, new Date(m.created_at).toISOString().slice(0, 10), m.last_login_at ? new Date(m.last_login_at).toISOString().slice(0, 10) : '']));
});

/* ---------- leads ---------- */
function leadFilter(q) {
  const args = []; const w = [];
  if (q.status === 'open') w.push(`l.status = ANY('{${OPEN_LEAD.join(',')}}')`);
  else if (LEAD_STATUSES.includes(q.status)) { args.push(q.status); w.push(`l.status = $${args.length}`); }
  if (q.duplicates === '1') w.push("l.duplicate_of IS NOT NULL AND l.status = 'under_review'");
  if (q.due === '1') w.push(`l.follow_up_on <= CURRENT_DATE AND l.status = ANY('{${OPEN_LEAD.join(',')}}')`);
  if (Number(q.marketer)) { args.push(Number(q.marketer)); w.push(`l.marketer_id = $${args.length}`); }
  if (q.assigned === 'me' && q.userId) { args.push(q.userId); w.push(`l.assigned_to = $${args.length}`); } else if (q.assigned === 'none') w.push('l.assigned_to IS NULL');
  if (q.q) { args.push(`%${String(q.q).slice(0, 60)}%`); w.push(`(l.client_name ILIKE $${args.length} OR l.company ILIKE $${args.length} OR l.lead_no ILIKE $${args.length} OR l.email ILIKE $${args.length})`); }
  return { where: w.length ? `WHERE ${w.join(' AND ')}` : '', args };
}
partnersAdmin.get('/leads', staff, async (req, res) => {
  const { page: p, size, offset } = page(req.query);
  const { where, args } = leadFilter({ ...req.query, userId: req.user.id });
  const total = Number((await db.one(`SELECT count(*)::int AS n FROM partner_leads l ${where}`, args)).n);
  const rows = await db.rows(`SELECT l.id, l.lead_no, l.client_name, l.company, l.country, l.status, l.budget, l.follow_up_on, l.meeting_at, l.duplicate_of, l.created_at, l.updated_at,
      m.name AS marketer, m.code AS marketer_code, s.name AS service, u.name AS assigned_name
    FROM partner_leads l LEFT JOIN marketers m ON m.id = l.marketer_id LEFT JOIN partner_services s ON s.id = l.service_id LEFT JOIN users u ON u.id = l.assigned_to
    ${where} ORDER BY l.created_at DESC LIMIT ${size} OFFSET ${offset}`, args);
  const counts = await db.rows('SELECT status, count(*)::int AS n FROM partner_leads GROUP BY status');
  res.json({ rows, total, page: p, size, counts: Object.fromEntries(counts.map((c) => [c.status, c.n])) });
});
partnersAdmin.get('/leads/:id', staff, async (req, res) => {
  const l = await db.one(`SELECT l.*, m.name AS marketer, m.code AS marketer_code, m.email AS marketer_email, s.name AS service, u.name AS assigned_name, d.lead_no AS duplicate_no
    FROM partner_leads l LEFT JOIN marketers m ON m.id = l.marketer_id LEFT JOIN partner_services s ON s.id = l.service_id LEFT JOIN users u ON u.id = l.assigned_to
    LEFT JOIN partner_leads d ON d.id = l.duplicate_of WHERE l.id = $1`, [id(req)]);
  if (!l) throw notFound();
  const s = await getSettings();
  const [events, files, dup, project] = await Promise.all([
    db.rows(`SELECT e.*, u.name AS user_name, m.name AS marketer_name FROM partner_lead_events e LEFT JOIN users u ON u.id = e.user_id
      LEFT JOIN marketers m ON m.id = e.marketer_id WHERE e.lead_id = $1 ORDER BY e.created_at`, [l.id]),
    filesOf('lead', [l.id]),
    findDuplicates(l, { excludeId: l.id, excludeEnquiry: l.enquiry_id, protectDays: s.partners.protectDays }),
    db.one('SELECT id, project_no, status FROM partner_projects WHERE lead_id = $1', [l.id]),
  ]);
  if (dup.client && dup.client.id === l.client_id) dup.client = null; // the client this lead itself became
  const dupMarketers = dup.leads.length ? await db.rows('SELECT id, name, code FROM marketers WHERE id = ANY($1::int[])', [dup.leads.map((x) => x.marketer_id)]) : [];
  res.json({ ...l, status_label: LEAD_LABELS[l.status], events, files, project, duplicates: { ...dup, leads: dup.leads.map((x) => ({ ...x, marketer: dupMarketers.find((mm) => mm.id === x.marketer_id) })) } });
});
const LEAD_EDIT = {
  client_name: { type: 'text', min: 2, max: 120, required: true }, company: { type: 'text', max: 120 }, email: { type: 'email' }, phone: { type: 'text', max: 30 },
  whatsapp: { type: 'text', max: 30 }, country: { type: 'text', max: 60 }, service_id: { type: 'int', min: 1 }, budget: { type: 'text', max: 60 },
  website: { type: 'text', max: 300 }, expected_close: { type: 'date' }, assigned_to: { type: 'int', min: 1 }, follow_up_on: { type: 'date' }, meeting_at: { type: 'datetime' },
};
partnersAdmin.put('/leads/:id', staff, async (req, res) => {
  const d = clean(req.body, LEAD_EDIT);
  const before = await db.one('SELECT * FROM partner_leads WHERE id = $1', [id(req)]);
  if (!before) throw notFound();
  if (d.assigned_to && !(await db.one("SELECT id FROM users WHERE id = $1 AND active AND role IN ('super_admin', 'admin', 'sales')", [d.assigned_to]))) throw bad('Choose someone from the sales team', { assigned_to: 'Not in the sales team' });
  const keys = leadKeys(d);
  const l = await db.one(`UPDATE partner_leads SET client_name = $2, company = $3, email = $4, phone = $5, whatsapp = $6, country = $7, service_id = $8, budget = $9, website = $10,
      expected_close = $11, assigned_to = $12, follow_up_on = $13, meeting_at = $14, email_key = $15, phone_key = $16, domain_key = $17, company_key = $18, updated_at = now()
    WHERE id = $1 RETURNING *`, [before.id, d.client_name, d.company, d.email, d.phone, d.whatsapp, d.country, d.service_id, d.budget, d.website, d.expected_close,
    d.assigned_to, d.follow_up_on, d.meeting_at, keys.email_key, keys.phone_key, keys.domain_key, keys.company_key]);
  const ev = async (kind, body, internal = true) => db.query('INSERT INTO partner_lead_events (lead_id, kind, body, internal, user_id) VALUES ($1, $2, $3, $4, $5)', [l.id, kind, body, internal, req.user.id]);
  if ((before.assigned_to || null) !== (l.assigned_to || null)) {
    const u = l.assigned_to ? await db.one('SELECT name FROM users WHERE id = $1', [l.assigned_to]) : null;
    await ev('assign', u ? `Assigned to ${u.name}` : 'Unassigned', false);
  }
  if (String(before.follow_up_on || '') !== String(l.follow_up_on || '')) await ev('followup', l.follow_up_on ? `Follow-up set for ${l.follow_up_on}` : 'Follow-up cleared');
  const mt = (x) => (x ? new Date(x).toISOString() : '');
  if (mt(before.meeting_at) !== mt(l.meeting_at) && l.meeting_at) {
    const when = new Date(l.meeting_at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/London' });
    await ev('meeting', `Client meeting on ${when} (UK time)`, false);
    if (l.marketer_id) await notify(l.marketer_id, `Meeting booked with ${l.client_name}`, `${l.lead_no}: ${when} (UK time).`, `/leads/${l.id}`);
  }
  await audit(req, 'update', 'partner_lead', l.id, `Updated ${l.lead_no}`);
  res.json(l);
});
partnersAdmin.post('/leads/:id/status', staff, async (req, res) => {
  const d = clean(req.body, { status: { type: 'enum', values: LEAD_STATUSES, required: true }, note: { type: 'long', max: 2000 } });
  const l = await db.one('SELECT * FROM partner_leads WHERE id = $1', [id(req)]);
  if (!l) throw notFound();
  if (l.status === d.status) throw bad('The lead already has this status');
  if (['rejected', 'lost'].includes(d.status) && d.note.trim().length < 3) throw bad('Write a short reason; the marketer sees it', { note: 'Required' });
  await db.query('UPDATE partner_leads SET status = $2, updated_at = now() WHERE id = $1', [l.id, d.status]);
  await db.query('INSERT INTO partner_lead_events (lead_id, kind, from_status, to_status, body, user_id) VALUES ($1, $2, $3, $4, $5, $6)', [l.id, 'status', l.status, d.status, d.note.trim(), req.user.id]);
  await audit(req, 'update', 'partner_lead', l.id, `${l.lead_no}: ${LEAD_LABELS[l.status]} → ${LEAD_LABELS[d.status]}`);
  if (l.marketer_id && d.status !== 'under_review') {
    const won = d.status === 'won';
    await notify(l.marketer_id, won ? `Converted: ${l.client_name} is now a client` : `${l.lead_no} is now "${LEAD_LABELS[d.status]}"`, `${l.client_name}${d.note ? `: ${d.note.trim()}` : ''}`, `/leads/${l.id}`);
  }
  res.json({ ok: true, status: d.status });
});
partnersAdmin.post('/leads/:id/notes', staff, async (req, res) => {
  const d = clean(req.body, { body: { type: 'long', min: 2, max: 3000, required: true }, internal: { type: 'bool' } });
  const l = await db.one('SELECT id, lead_no, marketer_id, client_name FROM partner_leads WHERE id = $1', [id(req)]);
  if (!l) throw notFound();
  await db.query("INSERT INTO partner_lead_events (lead_id, kind, body, internal, user_id) VALUES ($1, 'note', $2, $3, $4)", [l.id, d.body, d.internal, req.user.id]);
  await db.query('UPDATE partner_leads SET updated_at = now() WHERE id = $1', [l.id]);
  if (!d.internal && l.marketer_id) await notify(l.marketer_id, `Message about ${l.lead_no}`, d.body.slice(0, 300), `/leads/${l.id}`, { email: false });
  res.status(201).json({ ok: true });
});
// the lead belongs to someone else (it was registered earlier by another marketer, or by nobody)
partnersAdmin.post('/leads/:id/owner', finance, async (req, res) => {
  const d = clean(req.body, { marketer_id: { type: 'int', min: 1 }, reason: { type: 'long', min: 5, max: 1000, required: true } });
  const l = await db.one('SELECT * FROM partner_leads WHERE id = $1', [id(req)]);
  if (!l) throw notFound();
  if (await db.one('SELECT 1 FROM partner_projects WHERE lead_id = $1', [l.id])) throw bad('This lead already has a project; change the project instead');
  const to = d.marketer_id ? await db.one("SELECT id, name, code FROM marketers WHERE id = $1 AND status = 'approved'", [d.marketer_id]) : null;
  if (d.marketer_id && !to) throw bad('Choose an approved marketer');
  await db.query('UPDATE partner_leads SET marketer_id = $2, duplicate_of = NULL, updated_at = now() WHERE id = $1', [l.id, to?.id || null]);
  await db.query("INSERT INTO partner_lead_events (lead_id, kind, body, internal, user_id) VALUES ($1, 'owner', $2, TRUE, $3)", [l.id, `Owner changed to ${to ? `${to.name} (${to.code})` : 'no marketer'}: ${d.reason}`, req.user.id]);
  await audit(req, 'update', 'partner_lead', l.id, `${l.lead_no} owner → ${to ? to.code : 'none'}: ${d.reason.slice(0, 200)}`);
  await activity(req, l.marketer_id, 'ownership_changed', `${l.lead_no} moved to ${to ? to.code : 'no marketer'}: ${d.reason.slice(0, 200)}`);
  if (l.marketer_id && l.marketer_id !== to?.id) await notify(l.marketer_id, `${l.lead_no} is no longer yours`, d.reason, '/leads');
  if (to) await notify(to.id, `${l.client_name} was added to your leads`, `${l.lead_no}: ${d.reason}`, `/leads/${l.id}`);
  res.json({ ok: true });
});
partnersAdmin.post('/leads/:id/keep', staff, async (req, res) => {
  const d = clean(req.body, { note: { type: 'long', min: 3, max: 1000, required: true } });
  const l = await db.one("UPDATE partner_leads SET duplicate_of = NULL, status = CASE WHEN status = 'under_review' THEN 'new' ELSE status END, updated_at = now() WHERE id = $1 RETURNING *", [id(req)]);
  if (!l) throw notFound();
  await db.query("INSERT INTO partner_lead_events (lead_id, kind, body, internal, user_id) VALUES ($1, 'duplicate', $2, TRUE, $3)", [l.id, `Checked, kept with this marketer: ${d.note}`, req.user.id]);
  await audit(req, 'update', 'partner_lead', l.id, `${l.lead_no}: duplicate check cleared`);
  res.json(l);
});
// turn the lead into a client of the company (reuses an existing client with the same email)
partnersAdmin.post('/leads/:id/convert', staff, async (req, res) => {
  const l = await db.one('SELECT * FROM partner_leads WHERE id = $1', [id(req)]);
  if (!l) throw notFound();
  if (l.client_id) return res.json({ client_id: l.client_id, existing: true });
  let c = l.email ? await db.one('SELECT id FROM clients WHERE lower(email) = lower($1)', [l.email]) : null;
  if (!c) {
    c = await db.one('INSERT INTO clients (name, company, email, phone, notes, created_by) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id',
      [l.client_name, l.company, l.email, l.phone || l.whatsapp, `From marketer lead ${l.lead_no}.`, req.user.id]);
  }
  await db.query('UPDATE partner_leads SET client_id = $2, updated_at = now() WHERE id = $1', [l.id, c.id]);
  await db.query("INSERT INTO partner_lead_events (lead_id, kind, body, internal, user_id) VALUES ($1, 'client', 'Added to Clients', TRUE, $2)", [l.id, req.user.id]);
  await audit(req, 'create', 'client', c.id, `Client from marketer lead ${l.lead_no}`);
  res.json({ client_id: c.id });
});
partnersAdmin.post('/leads/:id/files', staff, partnerUpload, async (req, res) => {
  const l = await db.one('SELECT id FROM partner_leads WHERE id = $1', [id(req)]);
  if (!l) throw notFound();
  res.status(201).json(await saveFile(req.file, 'lead', l.id, { userId: req.user.id }));
});
partnersAdmin.get('/leads.csv', staff, async (req, res) => {
  const { where, args } = leadFilter({ ...req.query, userId: req.user.id });
  const rows = await db.rows(`SELECT l.*, m.code AS marketer_code, m.name AS marketer, s.name AS service, u.name AS assigned_name FROM partner_leads l LEFT JOIN marketers m ON m.id = l.marketer_id
    LEFT JOIN partner_services s ON s.id = l.service_id LEFT JOIN users u ON u.id = l.assigned_to ${where} ORDER BY l.created_at DESC LIMIT 20000`, args);
  await audit(req, 'export', 'partner_lead', null, `Exported ${rows.length} marketer leads`);
  sendCsv(res, 'marketer-leads', ['Lead', 'Date', 'Marketer ID', 'Marketer', 'Client', 'Company', 'Email', 'Phone', 'Country', 'Service', 'Budget', 'Status', 'Salesperson', 'Follow-up', 'Source'],
    rows.map((l) => [l.lead_no, new Date(l.created_at).toISOString().slice(0, 10), l.marketer_code || '', l.marketer || '', l.client_name, l.company, l.email, l.phone, l.country, l.service || '', l.budget, LEAD_LABELS[l.status], l.assigned_name || '', l.follow_up_on || '', l.source]));
});

/* ---------- files (staff) ---------- */
partnersAdmin.get('/files/:id', staff, async (req, res) => {
  const f = await db.one('SELECT * FROM partner_files WHERE id = $1', [id(req)]);
  if (!f) throw notFound();
  if (['project', 'payout'].includes(f.owner_kind) && !isFinance(req)) throw new HttpError(403, 'Your role cannot open this file');
  sendFile(res, f);
});
partnersAdmin.delete('/files/:id', staff, async (req, res) => {
  const f = await db.one('SELECT * FROM partner_files WHERE id = $1', [id(req)]);
  if (!f) throw notFound();
  if (['project', 'payout'].includes(f.owner_kind) && !isFinance(req)) throw new HttpError(403, 'Your role cannot remove this file');
  await db.query('DELETE FROM partner_files WHERE id = $1', [f.id]);
  await removeFile(PARTNER_FILE_DIR, f.file);
  await audit(req, 'delete', `partner_${f.owner_kind}`, f.owner_id, `Removed file ${f.name}`);
  res.json({ ok: true });
});

/* ---------- services and commission rules ---------- */
const SERVICE_FIELDS = {
  name: { type: 'text', min: 2, max: 80, required: true }, description: { type: 'long', max: 2000 }, active: { type: 'bool' }, sort: { type: 'int', min: 0, max: 1000 },
  rate_type: { type: 'text', max: 10 }, rate: { type: 'text', max: 20 }, campaign_name: { type: 'text', max: 80 }, campaign_type: { type: 'text', max: 10 },
  campaign_rate: { type: 'text', max: 20 }, campaign_from: { type: 'date' }, campaign_until: { type: 'date' },
};
function rateOf(type, value, field) {
  if (!type) return [null, null];
  if (!['percent', 'fixed'].includes(type)) throw bad('Choose percentage or fixed amount', { [field]: 'Choose' });
  const n = Number(value);
  if (!(n >= 0) || (type === 'percent' && n > 100) || n > 1000000) throw bad('Check the rate', { [field]: type === 'percent' ? '0 to 100' : 'An amount' });
  return [type, n];
}
partnersAdmin.get('/services', staff, async (_req, res) => {
  const s = await getSettings();
  const rows = await db.rows(`SELECT s.*, (SELECT count(*)::int FROM partner_leads l WHERE l.service_id = s.id) AS leads,
    (SELECT count(*)::int FROM partner_projects p WHERE p.service_id = s.id) AS projects FROM partner_services s ORDER BY s.sort, s.name`);
  res.json({ rows: rows.map((r) => ({ ...r, effective: effectiveRate(s, null, r) })), defaults: { rate_type: s.partners.defaultType, rate: s.partners.defaultRate } });
});
async function saveService(req, existingId) {
  const d = clean(req.body, SERVICE_FIELDS);
  const [rt, r] = rateOf(d.rate_type, d.rate, 'rate');
  const [ct, cr] = rateOf(d.campaign_type, d.campaign_rate, 'campaign_rate');
  if (ct && d.campaign_from && d.campaign_until && d.campaign_until < d.campaign_from) throw bad('The campaign ends before it starts', { campaign_until: 'Check the dates' });
  const vals = [d.name, d.description, d.active, d.sort || 0, rt, r, d.campaign_name, ct, cr, ct ? d.campaign_from : null, ct ? d.campaign_until : null];
  try {
    return existingId
      ? await db.one(`UPDATE partner_services SET name = $2, description = $3, active = $4, sort = $5, rate_type = $6, rate = $7, campaign_name = $8, campaign_type = $9, campaign_rate = $10,
          campaign_from = $11, campaign_until = $12, updated_at = now() WHERE id = $1 RETURNING *`, [existingId, ...vals])
      : await db.one(`INSERT INTO partner_services (name, description, active, sort, rate_type, rate, campaign_name, campaign_type, campaign_rate, campaign_from, campaign_until)
          VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *`, vals);
  } catch (e) { if (e.code === '23505') throw new HttpError(409, 'A service with this name already exists'); throw e; }
}
partnersAdmin.post('/services', finance, async (req, res) => {
  const sv = await saveService(req);
  await audit(req, 'create', 'partner_service', sv.id, `Added service ${sv.name}`);
  res.status(201).json(sv);
});
partnersAdmin.put('/services/:id', finance, async (req, res) => {
  const before = await db.one('SELECT * FROM partner_services WHERE id = $1', [id(req)]);
  if (!before) throw notFound();
  const sv = await saveService(req, before.id);
  const r = (x, t) => (x[`${t}type`] ? `${x[`${t}type`]} ${Number(x[`${t}rate`])}` : 'default');
  await audit(req, 'update', 'partner_service', sv.id, `${sv.name}: rate ${r(before, 'rate_')} → ${r(sv, 'rate_')}, campaign ${r(before, 'campaign_')} → ${r(sv, 'campaign_')}, ${sv.active ? 'active' : 'inactive'}`.replace(/rate_type|rate_rate/g, ''));
  res.json(sv);
});
partnersAdmin.delete('/services/:id', finance, async (req, res) => {
  const sv = await db.one('SELECT * FROM partner_services WHERE id = $1', [id(req)]);
  if (!sv) throw notFound();
  if (await db.one('SELECT 1 FROM partner_leads WHERE service_id = $1 UNION ALL SELECT 1 FROM partner_projects WHERE service_id = $1 LIMIT 1', [sv.id])) throw bad('This service has leads or projects; switch it off instead');
  await db.query('DELETE FROM partner_services WHERE id = $1', [sv.id]);
  await audit(req, 'delete', 'partner_service', sv.id, `Deleted service ${sv.name}`);
  res.status(204).end();
});

/* ---------- projects and client payments (finance) ---------- */
const PROJECT_FIELDS = {
  lead_id: { type: 'int', min: 1, required: true }, title: { type: 'text', min: 3, max: 150, required: true }, contract_value: { type: 'text', max: 20, required: true },
  currency: { type: 'enum', values: CURRENCIES }, service_id: { type: 'int', min: 1 }, salesperson_id: { type: 'int', min: 1 },
  start_date: { type: 'date' }, due_date: { type: 'date' }, status: { type: 'enum', values: PROJECT_STATUSES },
};
const toMoney = (v, field) => { const n = Math.round(Number(String(v).replace(/[,£$€\s]/g, '')) * 100) / 100; if (!(n > 0) || n > 100000000) throw bad('Check the amount', { [field]: 'An amount above 0' }); return n; };
partnersAdmin.get('/projects', finance, async (req, res) => {
  const args = []; const w = [];
  if (PROJECT_STATUSES.includes(req.query.status)) { args.push(req.query.status); w.push(`p.status = $${args.length}`); }
  if (Number(req.query.marketer)) { args.push(Number(req.query.marketer)); w.push(`p.marketer_id = $${args.length}`); }
  if (req.query.q) { args.push(`%${String(req.query.q).slice(0, 60)}%`); w.push(`(p.title ILIKE $${args.length} OR p.project_no ILIKE $${args.length} OR c.name ILIKE $${args.length} OR c.company ILIKE $${args.length})`); }
  const rows = await db.rows(`SELECT p.*, c.name AS client_name, c.company AS client_company, m.name AS marketer, m.code AS marketer_code, s.name AS service, u.name AS salesperson, l.lead_no,
      coalesce((SELECT sum(amount) FROM partner_payments y WHERE y.project_id = p.id AND y.verified), 0) AS received,
      (SELECT count(*)::int FROM partner_payments y WHERE y.project_id = p.id AND NOT y.verified) AS unverified,
      coalesce((SELECT sum(amount) FROM partner_commissions k WHERE k.project_id = p.id AND k.status IN ('pending', 'approved', 'paid')), 0) AS commission
    FROM partner_projects p JOIN clients c ON c.id = p.client_id JOIN marketers m ON m.id = p.marketer_id LEFT JOIN partner_services s ON s.id = p.service_id
    LEFT JOIN users u ON u.id = p.salesperson_id LEFT JOIN partner_leads l ON l.id = p.lead_id ${w.length ? `WHERE ${w.join(' AND ')}` : ''} ORDER BY p.created_at DESC LIMIT 500`, args);
  res.json(rows.map((r) => ({ ...r, received: Number(r.received), commission: Number(r.commission), contract_value: Number(r.contract_value), rate: Number(r.rate) })));
});
partnersAdmin.get('/projects/:id', finance, async (req, res) => {
  const p = await db.one(`SELECT p.*, c.name AS client_name, c.company AS client_company, m.name AS marketer, m.code AS marketer_code, s.name AS service, u.name AS salesperson, l.lead_no
    FROM partner_projects p JOIN clients c ON c.id = p.client_id JOIN marketers m ON m.id = p.marketer_id LEFT JOIN partner_services s ON s.id = p.service_id
    LEFT JOIN users u ON u.id = p.salesperson_id LEFT JOIN partner_leads l ON l.id = p.lead_id WHERE p.id = $1`, [id(req)]);
  if (!p) throw notFound();
  const [payments, commissions, files] = await Promise.all([
    db.rows('SELECT y.*, a.name AS created_name, b.name AS verified_name FROM partner_payments y LEFT JOIN users a ON a.id = y.created_by LEFT JOIN users b ON b.id = y.verified_by WHERE y.project_id = $1 ORDER BY y.received_on, y.id', [p.id]),
    db.rows('SELECT k.*, po.payout_no FROM partner_commissions k LEFT JOIN partner_payouts po ON po.id = k.payout_id WHERE k.project_id = $1 ORDER BY k.created_at', [p.id]),
    filesOf('project', [p.id]),
  ]);
  res.json({ ...p, contract_value: Number(p.contract_value), rate: Number(p.rate), payments, commissions, files });
});
partnersAdmin.post('/projects', finance, async (req, res) => {
  const d = clean(req.body, PROJECT_FIELDS);
  const value = toMoney(d.contract_value, 'contract_value');
  const l = await db.one('SELECT * FROM partner_leads WHERE id = $1', [d.lead_id]);
  if (!l) throw bad('Choose a lead', { lead_id: 'Not found' });
  if (!l.marketer_id) throw bad('This lead has no marketer; it does not need a commission project');
  if (l.status !== 'won') throw bad('Mark the lead as Won first', { lead_id: `It is "${LEAD_LABELS[l.status]}"` });
  if (l.duplicate_of) throw bad('Settle the duplicate check of this lead first');
  if (await db.one('SELECT 1 FROM partner_projects WHERE lead_id = $1', [l.id])) throw new HttpError(409, 'This lead already has a project');
  if (d.salesperson_id && !(await db.one("SELECT id FROM users WHERE id = $1 AND active AND role IN ('super_admin', 'admin', 'sales')", [d.salesperson_id]))) throw bad('Choose someone from the sales team', { salesperson_id: 'Not in the sales team' });
  if (d.start_date && d.due_date && d.due_date < d.start_date) throw bad('The end date is before the start', { due_date: 'Check the dates' });
  const s = await getSettings();
  const marketer = await db.one('SELECT * FROM marketers WHERE id = $1', [l.marketer_id]);
  const service = (d.service_id || l.service_id) ? await db.one('SELECT * FROM partner_services WHERE id = $1', [d.service_id || l.service_id]) : null;
  const rate = effectiveRate(s, marketer, service);
  let clientId = l.client_id;
  if (!clientId) {
    const c = (l.email && await db.one('SELECT id FROM clients WHERE lower(email) = lower($1)', [l.email]))
      || await db.one('INSERT INTO clients (name, company, email, phone, notes, created_by) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id', [l.client_name, l.company, l.email, l.phone || l.whatsapp, `From marketer lead ${l.lead_no}.`, req.user.id]);
    clientId = c.id;
    await db.query('UPDATE partner_leads SET client_id = $2 WHERE id = $1', [l.id, clientId]);
  }
  let p;
  try {
    p = await insertNumbered(db, 'partner_projects', 'project_no', 'PRJ', {
      lead_id: l.id, client_id: clientId, marketer_id: l.marketer_id, salesperson_id: d.salesperson_id || l.assigned_to || null, service_id: service?.id || null,
      title: d.title, contract_value: value, currency: d.currency || 'GBP', rate_type: rate.rate_type, rate: rate.rate, rate_source: rate.source,
      start_date: d.start_date, due_date: d.due_date, status: d.status || 'pending', created_by: req.user.id,
    });
  } catch (e) { if (e.code === '23505') throw new HttpError(409, 'This lead already has a project'); throw e; }
  await db.query("INSERT INTO partner_lead_events (lead_id, kind, body, user_id) VALUES ($1, 'project', $2, $3)", [l.id, `Project ${p.project_no} started: ${p.title}`, req.user.id]);
  await audit(req, 'create', 'partner_project', p.id, `${p.project_no} for ${l.lead_no}: ${fmt(value, p.currency)}, commission ${rate.rate_type === 'percent' ? `${rate.rate}%` : fmt(rate.rate, p.currency)} (${rate.source})`);
  await notify(l.marketer_id, `Project started for ${l.client_name}`, `${p.project_no}: ${p.title}. You earn commission as the client pays.`, '/projects');
  res.status(201).json(p);
});
partnersAdmin.put('/projects/:id', finance, async (req, res) => {
  const d = clean(req.body, {
    title: { type: 'text', min: 3, max: 150, required: true }, salesperson_id: { type: 'int', min: 1 }, start_date: { type: 'date' }, due_date: { type: 'date' },
    status: { type: 'enum', values: PROJECT_STATUSES, required: true }, progress: { type: 'int', min: 0, max: 100 }, progress_note: { type: 'long', max: 1000 },
    internal_notes: { type: 'long', max: 5000 }, contract_value: { type: 'text', max: 20 }, rate_type: { type: 'text', max: 10 }, rate: { type: 'text', max: 20 },
  });
  const p = await db.one('SELECT * FROM partner_projects WHERE id = $1', [id(req)]);
  if (!p) throw notFound();
  const hasPaid = await db.one('SELECT 1 FROM partner_payments WHERE project_id = $1 AND verified LIMIT 1', [p.id]);
  let value = Number(p.contract_value); let rt = p.rate_type; let rate = Number(p.rate);
  if (d.contract_value && toMoney(d.contract_value, 'contract_value') !== value) {
    if (hasPaid) throw bad('The contract value cannot change after a payment is verified. Add a commission adjustment instead.', { contract_value: 'Locked' });
    value = toMoney(d.contract_value, 'contract_value');
  }
  if (d.rate_type && (d.rate_type !== rt || Number(d.rate) !== rate)) {
    if (hasPaid) throw bad('The commission rate cannot change after a payment is verified.', { rate: 'Locked' });
    [rt, rate] = rateOf(d.rate_type, d.rate, 'rate');
  }
  const u = await db.one(`UPDATE partner_projects SET title = $2, salesperson_id = $3, start_date = $4, due_date = $5, status = $6, progress = $7, progress_note = $8, internal_notes = $9,
      contract_value = $10, rate_type = $11, rate = $12, rate_source = CASE WHEN $11 <> rate_type OR $12 <> rate THEN 'Set on the project' ELSE rate_source END, updated_at = now()
    WHERE id = $1 RETURNING *`, [p.id, d.title, d.salesperson_id, d.start_date, d.due_date, d.status, d.progress ?? p.progress, d.progress_note, d.internal_notes, value, rt, rate]);
  await audit(req, 'update', 'partner_project', p.id, `${p.project_no}: ${p.status} → ${u.status}${value !== Number(p.contract_value) ? `, value ${fmt(p.contract_value, p.currency)} → ${fmt(value, p.currency)}` : ''}${rt !== p.rate_type || rate !== Number(p.rate) ? `, rate ${p.rate_type} ${Number(p.rate)} → ${rt} ${rate}` : ''}`);
  if (u.status !== p.status) await notify(p.marketer_id, `${p.project_no} is now ${u.status.replace('_', ' ')}`, u.progress_note || '', '/projects', { email: ['completed', 'cancelled'].includes(u.status) });
  res.json(u);
});
partnersAdmin.post('/projects/:id/files', finance, partnerUpload, async (req, res) => {
  const p = await db.one('SELECT id, project_no FROM partner_projects WHERE id = $1', [id(req)]);
  if (!p) throw notFound();
  const f = await saveFile(req.file, 'project', p.id, { userId: req.user.id });
  await audit(req, 'create', 'partner_project', p.id, `${p.project_no}: added ${f.name}`);
  res.status(201).json(f);
});
partnersAdmin.post('/projects/:id/payments', finance, async (req, res) => {
  const d = clean(req.body, {
    amount: { type: 'text', max: 20, required: true }, refund: { type: 'bool' }, received_on: { type: 'date', required: true },
    method: { type: 'text', max: 40 }, reference: { type: 'text', max: 80 }, note: { type: 'long', max: 1000 },
  });
  const p = await db.one('SELECT * FROM partner_projects WHERE id = $1', [id(req)]);
  if (!p) throw notFound();
  const amount = toMoney(d.amount, 'amount') * (d.refund ? -1 : 1);
  if (d.received_on > new Date().toISOString().slice(0, 10)) throw bad('The date cannot be in the future', { received_on: 'Check the date' });
  if (d.refund) {
    const got = Number((await db.one('SELECT coalesce(sum(amount), 0) AS s FROM partner_payments WHERE project_id = $1 AND verified', [p.id])).s);
    if (-amount > got) throw bad(`A refund cannot be more than the verified payments (${fmt(got, p.currency)})`, { amount: 'Too much' });
  }
  if (d.reference && await db.one('SELECT 1 FROM partner_payments WHERE project_id = $1 AND lower(reference) = lower($2)', [p.id, d.reference])) {
    throw new HttpError(409, 'A payment with this reference is already recorded on this project');
  }
  const y = await db.one('INSERT INTO partner_payments (project_id, amount, received_on, method, reference, note, created_by) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *',
    [p.id, amount, d.received_on, d.method, d.reference, d.note, req.user.id]);
  await audit(req, 'create', 'partner_payment', y.id, `${p.project_no}: recorded ${d.refund ? 'refund' : 'payment'} ${fmt(amount, p.currency)} (not verified yet)`);
  res.status(201).json(y);
});
partnersAdmin.post('/payments/:id/verify', finance, async (req, res) => {
  const r = await db.tx((q) => verifyPayment(q, id(req), req.user));
  const { project: p, commission: c } = r;
  await audit(req, 'verify', 'partner_payment', r.payment.id, `${p.project_no}: verified ${fmt(r.payment.amount, p.currency)} → commission ${fmt(c.amount, c.currency)} (${c.status})`);
  if (Number(c.amount) !== 0) {
    await notify(p.marketer_id, Number(c.amount) > 0 ? `Commission of ${fmt(c.amount, c.currency)} earned` : `Commission reduced by ${fmt(-c.amount, c.currency)}`,
      Number(c.amount) > 0 ? `The client paid on ${p.project_no}. It is waiting for approval.` : `A refund was made on ${p.project_no}.`, '/commissions');
  }
  res.json(r);
});
partnersAdmin.delete('/payments/:id', finance, async (req, res) => {
  const y = await db.one('DELETE FROM partner_payments WHERE id = $1 AND NOT verified RETURNING *', [id(req)]);
  if (!y) throw bad('Only payments that are not verified yet can be removed');
  await audit(req, 'delete', 'partner_payment', y.id, `Removed unverified payment of ${Number(y.amount).toFixed(2)} (project ${y.project_id})`);
  res.status(204).end();
});

/* ---------- commissions (finance) ---------- */
function commissionFilter(q) {
  const args = []; const w = [];
  if (['pending', 'approved', 'cancelled', 'paid'].includes(q.status)) { args.push(q.status); w.push(`k.status = $${args.length}`); }
  if (q.status === 'unpaid') w.push("k.status = 'approved' AND k.payout_id IS NULL");
  if (Number(q.marketer)) { args.push(Number(q.marketer)); w.push(`k.marketer_id = $${args.length}`); }
  if (CURRENCIES.includes(q.currency)) { args.push(q.currency); w.push(`k.currency = $${args.length}`); }
  return { where: w.length ? `WHERE ${w.join(' AND ')}` : '', args };
}
const COMMISSION_SQL = `SELECT k.*, m.name AS marketer, m.code AS marketer_code, p.project_no, p.title AS project, po.payout_no, a.name AS approved_name, c.name AS created_name
  FROM partner_commissions k JOIN marketers m ON m.id = k.marketer_id LEFT JOIN partner_projects p ON p.id = k.project_id LEFT JOIN partner_payouts po ON po.id = k.payout_id
  LEFT JOIN users a ON a.id = k.approved_by LEFT JOIN users c ON c.id = k.created_by`;
partnersAdmin.get('/commissions', finance, async (req, res) => {
  const { page: p, size, offset } = page(req.query);
  const { where, args } = commissionFilter(req.query);
  const total = Number((await db.one(`SELECT count(*)::int AS n FROM partner_commissions k ${where}`, args)).n);
  const rows = await db.rows(`${COMMISSION_SQL} ${where} ORDER BY k.created_at DESC LIMIT ${size} OFFSET ${offset}`, args);
  const sums = await db.rows(`SELECT k.currency, k.status, sum(k.amount) AS total, count(*)::int AS n FROM partner_commissions k ${where} GROUP BY 1, 2`, args);
  res.json({ rows, total, page: p, size, sums: sums.map((s) => ({ ...s, total: Number(s.total) })) });
});
partnersAdmin.post('/commissions/approve', finance, async (req, res) => {
  const ids = (Array.isArray(req.body?.ids) ? req.body.ids : []).map(Number).filter((x) => Number.isInteger(x) && x > 0).slice(0, 500);
  if (!ids.length) throw bad('Choose commission lines to approve');
  const done = await db.rows("UPDATE partner_commissions SET status = 'approved', approved_by = $2, approved_at = now(), updated_at = now() WHERE id = ANY($1::int[]) AND status = 'pending' RETURNING *", [ids, req.user.id]);
  const by = new Map();
  for (const c of done) { const k = `${c.marketer_id}|${c.currency}`; by.set(k, (by.get(k) || 0) + Math.round(Number(c.amount) * 100)); }
  for (const [k, v] of by) {
    const [mid, cur] = k.split('|');
    await notify(Number(mid), `Commission approved: ${fmt(v / 100, cur)}`, 'You can ask for a payout once your approved balance reaches the minimum.', '/payouts');
  }
  await audit(req, 'approve', 'partner_commission', null, `Approved ${done.length} commission line(s): ${done.map((c) => `#${c.id} ${fmt(c.amount, c.currency)}`).join(', ').slice(0, 400)}`);
  res.json({ approved: done.length });
});
partnersAdmin.post('/commissions/:id/cancel', finance, async (req, res) => {
  const d = clean(req.body, { reason: { type: 'long', min: 5, max: 1000, required: true } });
  const c = await db.one("UPDATE partner_commissions SET status = 'cancelled', cancel_reason = $2, updated_at = now() WHERE id = $1 AND status IN ('pending', 'approved') AND payout_id IS NULL RETURNING *", [id(req), d.reason]);
  if (!c) throw bad('Only pending or approved lines that are not in a payout request can be cancelled');
  await audit(req, 'cancel', 'partner_commission', c.id, `Cancelled ${fmt(c.amount, c.currency)} for marketer ${c.marketer_id}: ${d.reason.slice(0, 200)}`);
  await notify(c.marketer_id, `Commission of ${fmt(c.amount, c.currency)} cancelled`, d.reason, '/commissions');
  res.json(c);
});
partnersAdmin.post('/commissions/adjust', finance, async (req, res) => {
  const d = clean(req.body, {
    marketer_id: { type: 'int', min: 1, required: true }, project_id: { type: 'int', min: 1 }, currency: { type: 'enum', values: CURRENCIES, required: true },
    amount: { type: 'text', max: 20, required: true }, reason: { type: 'long', min: 5, max: 1000, required: true },
  });
  const amount = Math.round(Number(String(d.amount).replace(/[,£$€\s]/g, '')) * 100) / 100;
  if (!amount || Math.abs(amount) > 1000000) throw bad('Enter an amount, with a minus sign to take money off', { amount: 'Not zero' });
  const m = await db.one("SELECT id, name FROM marketers WHERE id = $1 AND status IN ('approved', 'suspended')", [d.marketer_id]);
  if (!m) throw bad('Choose a marketer', { marketer_id: 'Not found' });
  if (d.project_id && !(await db.one('SELECT 1 FROM partner_projects WHERE id = $1 AND marketer_id = $2', [d.project_id, m.id]))) throw bad('That project is not this marketer\'s', { project_id: 'Check' });
  const c = await db.one(`INSERT INTO partner_commissions (marketer_id, project_id, kind, amount, currency, status, note, approved_by, approved_at, created_by)
    VALUES ($1, $2, 'adjustment', $3, $4, 'approved', $5, $6, now(), $6) RETURNING *`, [m.id, d.project_id, amount, d.currency, d.reason, req.user.id]);
  await audit(req, 'adjust', 'partner_commission', c.id, `Adjustment ${fmt(amount, d.currency)} for ${m.name}: ${d.reason.slice(0, 200)}`);
  await notify(m.id, `Commission adjustment: ${fmt(amount, d.currency)}`, d.reason, '/commissions');
  res.status(201).json(c);
});
partnersAdmin.get('/commissions.csv', finance, async (req, res) => {
  const { where, args } = commissionFilter(req.query);
  const rows = await db.rows(`${COMMISSION_SQL} ${where} ORDER BY k.created_at DESC LIMIT 50000`, args);
  await audit(req, 'export', 'partner_commission', null, `Exported ${rows.length} commission lines`);
  sendCsv(res, 'commissions', ['Date', 'Marketer ID', 'Marketer', 'Project', 'Type', 'Base', 'Rate', 'Commission', 'Currency', 'Status', 'Payout', 'Approved by', 'Details'],
    rows.map((c) => [new Date(c.created_at).toISOString().slice(0, 10), c.marketer_code, c.marketer, c.project_no || '', c.kind, c.base_amount == null ? '' : Number(c.base_amount), c.rate == null ? '' : `${c.rate_type} ${Number(c.rate)}`, Number(c.amount), c.currency, c.status, c.payout_no || '', c.approved_name || '', c.cancel_reason || c.note]));
});

/* ---------- payouts (finance) ---------- */
partnersAdmin.get('/payouts', finance, async (req, res) => {
  const args = []; let w = '';
  if (['requested', 'approved', 'rejected', 'paid'].includes(req.query.status)) { args.push(req.query.status); w = 'WHERE po.status = $1'; }
  if (req.query.status === 'open') w = "WHERE po.status IN ('requested', 'approved')";
  res.json(await db.rows(`SELECT po.*, m.name AS marketer, m.code AS marketer_code, m.email AS marketer_email, u.name AS decided_name
    FROM partner_payouts po JOIN marketers m ON m.id = po.marketer_id LEFT JOIN users u ON u.id = po.decided_by ${w} ORDER BY po.created_at DESC LIMIT 500`, args));
});
partnersAdmin.get('/payouts/:id', finance, async (req, res) => {
  const po = await db.one('SELECT po.*, m.name AS marketer, m.code AS marketer_code, m.email AS marketer_email, m.payout_method AS profile_method, m.payout_details AS profile_details FROM partner_payouts po JOIN marketers m ON m.id = po.marketer_id WHERE po.id = $1', [id(req)]);
  if (!po) throw notFound();
  const lines = await db.rows('SELECT k.id, k.kind, k.amount, k.currency, k.status, k.note, k.created_at, p.project_no FROM partner_commissions k LEFT JOIN partner_projects p ON p.id = k.project_id WHERE k.payout_id = $1 ORDER BY k.created_at', [po.id]);
  const files = await filesOf('payout', [po.id]);
  res.json({ ...po, lines, files });
});
async function payoutStep(req, from, to, extra = '', args = []) {
  const po = await db.one(`UPDATE partner_payouts SET status = '${to}', decided_by = $2, decided_at = now(), updated_at = now() ${extra} WHERE id = $1 AND status = ANY($3::text[]) RETURNING *`, [id(req), req.user.id, from, ...args]);
  if (!po) throw bad(`Only ${from.join(' or ')} payouts can be ${to}`);
  return po;
}
partnersAdmin.post('/payouts/:id/approve', finance, async (req, res) => {
  const po = await payoutStep(req, ['requested'], 'approved');
  await audit(req, 'approve', 'partner_payout', po.id, `Approved ${po.payout_no} ${fmt(po.amount, po.currency)}`);
  await notify(po.marketer_id, `Payout ${po.payout_no} approved`, `${fmt(po.amount, po.currency)} will be sent by ${po.method}.`, '/payouts');
  res.json(po);
});
partnersAdmin.post('/payouts/:id/reject', finance, async (req, res) => {
  const d = clean(req.body, { reason: { type: 'long', min: 5, max: 1000, required: true } });
  const po = await db.tx(async (q) => {
    const row = (await q.query("UPDATE partner_payouts SET status = 'rejected', reject_reason = $3, decided_by = $2, decided_at = now(), updated_at = now() WHERE id = $1 AND status IN ('requested', 'approved') RETURNING *", [id(req), req.user.id, d.reason])).rows[0];
    if (!row) throw bad('Only open payout requests can be rejected');
    await q.query('UPDATE partner_commissions SET payout_id = NULL, updated_at = now() WHERE payout_id = $1', [row.id]); // the money stays approved, ready for a new request
    return row;
  });
  await audit(req, 'reject', 'partner_payout', po.id, `Rejected ${po.payout_no}: ${d.reason.slice(0, 200)}`);
  await notify(po.marketer_id, `Payout ${po.payout_no} was not made`, `${d.reason}\n\nYour approved commission is still in your balance.`, '/payouts');
  res.json(po);
});
partnersAdmin.post('/payouts/:id/paid', finance, async (req, res) => {
  const d = clean(req.body, { paid_on: { type: 'date', required: true }, paid_method: { type: 'text', min: 2, max: 40, required: true }, reference: { type: 'text', min: 2, max: 80, required: true } });
  if (d.paid_on > new Date().toISOString().slice(0, 10)) throw bad('The payment date cannot be in the future', { paid_on: 'Check the date' });
  const po = await db.tx(async (q) => {
    const row = (await q.query("UPDATE partner_payouts SET status = 'paid', paid_on = $3, paid_method = $4, reference = $5, decided_by = $2, decided_at = now(), updated_at = now() WHERE id = $1 AND status = 'approved' RETURNING *",
      [id(req), req.user.id, d.paid_on, d.paid_method, d.reference])).rows[0];
    if (!row) throw bad('Approve the payout before marking it paid');
    const n = (await q.query("UPDATE partner_commissions SET status = 'paid', updated_at = now() WHERE payout_id = $1 AND status = 'approved' RETURNING amount", [row.id])).rows;
    const sum = Math.round(n.reduce((t, r) => t + Number(r.amount) * 100, 0));
    if (sum !== Math.round(Number(row.amount) * 100)) throw new HttpError(409, 'The commission lines of this payout have changed. Reject it and ask the marketer to request again.');
    return row;
  });
  await audit(req, 'paid', 'partner_payout', po.id, `Paid ${po.payout_no} ${fmt(po.amount, po.currency)} by ${d.paid_method}, ref ${d.reference}`);
  await notify(po.marketer_id, `Payout ${po.payout_no} sent: ${fmt(po.amount, po.currency)}`, `Paid on ${d.paid_on} by ${d.paid_method}. Reference: ${d.reference}.`, '/payouts');
  res.json(po);
});
partnersAdmin.post('/payouts/:id/proof', finance, partnerUpload, async (req, res) => {
  const po = await db.one('SELECT id, payout_no FROM partner_payouts WHERE id = $1', [id(req)]);
  if (!po) throw notFound();
  const f = await saveFile(req.file, 'payout', po.id, { userId: req.user.id });
  await db.query('UPDATE partner_payouts SET proof_file = $2, updated_at = now() WHERE id = $1', [po.id, f.id]);
  await audit(req, 'create', 'partner_payout', po.id, `${po.payout_no}: proof of payment ${f.name}`);
  res.status(201).json(f);
});

/* ---------- performance reports (finance) ---------- */
async function report(q) {
  const from = /^\d{4}-\d{2}-\d{2}$/.test(q.from || '') ? q.from : `${new Date().getFullYear()}-01-01`;
  const to = /^\d{4}-\d{2}-\d{2}$/.test(q.to || '') ? q.to : new Date().toISOString().slice(0, 10);
  const period = ['month', 'quarter', 'year'].includes(q.period) ? q.period : 'month';
  const lw = ['l.created_at >= $1::date', "l.created_at < $2::date + interval '1 day'"]; const la = [from, to];
  const add = (cond, v) => { la.push(v); lw.push(cond.replace('?', `$${la.length}`)); };
  if (Number(q.marketer)) add('l.marketer_id = ?', Number(q.marketer));
  if (q.country) add("coalesce(nullif(l.country, ''), m.country) = ?", String(q.country));
  if (Number(q.service)) add('l.service_id = ?', Number(q.service));
  if (LEAD_STATUSES.includes(q.lead_status)) add('l.status = ?', q.lead_status);
  const L = `FROM partner_leads l LEFT JOIN marketers m ON m.id = l.marketer_id LEFT JOIN partner_services s ON s.id = l.service_id WHERE ${lw.join(' AND ')}`;
  const leadAgg = `count(*)::int AS leads, count(*) FILTER (WHERE l.status IN ('qualified', 'meeting', 'proposal', 'negotiation', 'won'))::int AS qualified, count(*) FILTER (WHERE l.status = 'won')::int AS won`;

  const pw = ['p.created_at >= $1::date', "p.created_at < $2::date + interval '1 day'"]; const pa = [from, to];
  const addp = (cond, v) => { pa.push(v); pw.push(cond.replace('?', `$${pa.length}`)); };
  if (Number(q.marketer)) addp('p.marketer_id = ?', Number(q.marketer));
  if (q.country) addp("coalesce(nullif(l.country, ''), m.country) = ?", String(q.country));
  if (Number(q.service)) addp('p.service_id = ?', Number(q.service));
  if (PROJECT_STATUSES.includes(q.project_status)) addp('p.status = ?', q.project_status);
  const Pj = `FROM partner_projects p JOIN marketers m ON m.id = p.marketer_id LEFT JOIN partner_leads l ON l.id = p.lead_id LEFT JOIN partner_services s ON s.id = p.service_id WHERE ${pw.join(' AND ')}`;

  const kw = ['k.created_at >= $1::date', "k.created_at < $2::date + interval '1 day'"]; const ka = [from, to];
  const addk = (cond, v) => { ka.push(v); kw.push(cond.replace('?', `$${ka.length}`)); };
  if (Number(q.marketer)) addk('k.marketer_id = ?', Number(q.marketer));
  if (q.country) addk("coalesce(nullif(l.country, ''), m.country) = ?", String(q.country));
  if (Number(q.service)) addk('p.service_id = ?', Number(q.service));
  if (['pending', 'approved', 'cancelled', 'paid'].includes(q.commission_status)) addk('k.status = ?', q.commission_status);
  const K = `FROM partner_commissions k JOIN marketers m ON m.id = k.marketer_id LEFT JOIN partner_projects p ON p.id = k.project_id LEFT JOIN partner_leads l ON l.id = p.lead_id LEFT JOIN partner_services s ON s.id = p.service_id WHERE ${kw.join(' AND ')}`;
  const kAgg = `coalesce(sum(k.amount) FILTER (WHERE k.status IN ('pending', 'approved', 'paid')), 0) AS generated, coalesce(sum(k.amount) FILTER (WHERE k.status = 'pending'), 0) AS pending,
    coalesce(sum(k.amount) FILTER (WHERE k.status = 'approved'), 0) AS approved, coalesce(sum(k.amount) FILTER (WHERE k.status = 'paid'), 0) AS paid`;
  const trunc = { month: "to_char(date_trunc('month', X), 'YYYY-MM')", quarter: "to_char(date_trunc('quarter', X), 'YYYY') || '-Q' || to_char(X, 'Q')", year: "to_char(X, 'YYYY')" }[period];

  const [marketers, leadTot, projTot, kTot, byMarketerL, byMarketerP, byMarketerK, byCountryL, byCountryP, byServiceL, byServiceP, byPeriodL, byPeriodP, byPeriodK, byCountryK, byServiceK] = await Promise.all([
    db.one(`SELECT count(*)::int AS registered, count(*) FILTER (WHERE status = 'approved' AND EXISTS (SELECT 1 FROM partner_leads x WHERE x.marketer_id = marketers.id AND x.created_at > now() - interval '90 days'))::int AS active,
      count(*) FILTER (WHERE status = 'suspended' OR (status = 'approved' AND NOT EXISTS (SELECT 1 FROM partner_leads x WHERE x.marketer_id = marketers.id AND x.created_at > now() - interval '90 days')))::int AS inactive,
      count(*) FILTER (WHERE status IN ('pending', 'info_requested'))::int AS pending, count(*) FILTER (WHERE status = 'rejected')::int AS rejected FROM marketers`),
    db.one(`SELECT ${leadAgg} ${L}`, la),
    db.rows(`SELECT p.currency, count(*)::int AS projects, coalesce(sum(p.contract_value), 0) AS revenue,
      coalesce(sum((SELECT sum(y.amount) FROM partner_payments y WHERE y.project_id = p.id AND y.verified)), 0) AS received ${Pj} AND p.status <> 'cancelled' GROUP BY p.currency`, pa),
    db.rows(`SELECT k.currency, ${kAgg} ${K} GROUP BY k.currency`, ka),
    db.rows(`SELECT l.marketer_id AS key, ${leadAgg} ${L} GROUP BY 1`, la),
    db.rows(`SELECT p.marketer_id AS key, p.currency, count(*)::int AS projects, coalesce(sum(p.contract_value), 0) AS revenue ${Pj} AND p.status <> 'cancelled' GROUP BY 1, 2`, pa),
    db.rows(`SELECT k.marketer_id AS key, k.currency, ${kAgg} ${K} GROUP BY 1, 2`, ka),
    db.rows(`SELECT coalesce(nullif(l.country, ''), m.country, 'Unknown') AS key, ${leadAgg} ${L} GROUP BY 1`, la),
    db.rows(`SELECT coalesce(nullif(l.country, ''), m.country, 'Unknown') AS key, p.currency, count(*)::int AS projects, coalesce(sum(p.contract_value), 0) AS revenue ${Pj} AND p.status <> 'cancelled' GROUP BY 1, 2`, pa),
    db.rows(`SELECT coalesce(s.name, 'Not set') AS key, ${leadAgg} ${L} GROUP BY 1`, la),
    db.rows(`SELECT coalesce(s.name, 'Not set') AS key, p.currency, count(*)::int AS projects, coalesce(sum(p.contract_value), 0) AS revenue ${Pj} AND p.status <> 'cancelled' GROUP BY 1, 2`, pa),
    db.rows(`SELECT ${trunc.replace(/X/g, 'l.created_at')} AS key, ${leadAgg} ${L} GROUP BY 1`, la),
    db.rows(`SELECT ${trunc.replace(/X/g, 'p.created_at')} AS key, p.currency, count(*)::int AS projects, coalesce(sum(p.contract_value), 0) AS revenue ${Pj} AND p.status <> 'cancelled' GROUP BY 1, 2`, pa),
    db.rows(`SELECT ${trunc.replace(/X/g, 'k.created_at')} AS key, k.currency, ${kAgg} ${K} GROUP BY 1, 2`, ka),
    db.rows(`SELECT coalesce(nullif(l.country, ''), m.country, 'Unknown') AS key, k.currency, ${kAgg} ${K} GROUP BY 1, 2`, ka),
    db.rows(`SELECT coalesce(s.name, 'Not set') AS key, k.currency, ${kAgg} ${K} GROUP BY 1, 2`, ka),
  ]);
  const num = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, ['key', 'currency'].includes(k) ? v : Number(v)]));
  // money per currency is kept as { GBP: 1200, USD: 300 }
  const merge = (leadRows, projRows = [], kRows = []) => {
    const map = new Map();
    const get = (k) => { if (!map.has(k)) map.set(k, { key: k, leads: 0, qualified: 0, won: 0, projects: 0, revenue: {}, commission: {}, paid: {} }); return map.get(k); };
    for (const r of leadRows) Object.assign(get(r.key), { leads: r.leads, qualified: r.qualified, won: r.won });
    for (const r of projRows) { const x = get(r.key); x.projects += r.projects; x.revenue[r.currency] = Number(r.revenue); }
    for (const r of kRows) { const x = get(r.key); x.commission[r.currency] = Number(r.generated); x.paid[r.currency] = Number(r.paid); }
    return [...map.values()].map((x) => ({ ...x, conversion: x.leads ? Math.round((x.won / x.leads) * 1000) / 10 : null }));
  };
  const names = await db.rows('SELECT id, name, code, country FROM marketers');
  const byMarketer = merge(byMarketerL, byMarketerP, byMarketerK).filter((x) => x.key != null).map((x) => { const m = names.find((n) => n.id === x.key); return { ...x, name: m ? `${m.name} (${m.code || 'no ID'})` : 'Unknown', country: m?.country || '' }; })
    .sort((a, b) => b.won - a.won || b.leads - a.leads);
  return {
    from, to, period, marketers,
    leads: { ...leadTot, conversion: leadTot.leads ? Math.round((leadTot.won / leadTot.leads) * 1000) / 10 : null },
    projects: projTot.map(num), commissions: kTot.map(num),
    byMarketer, byCountry: merge(byCountryL, byCountryP, byCountryK).sort((a, b) => b.leads - a.leads), byService: merge(byServiceL, byServiceP, byServiceK).sort((a, b) => b.leads - a.leads),
    byPeriod: merge(byPeriodL, byPeriodP, byPeriodK).sort((a, b) => String(a.key).localeCompare(String(b.key))),
  };
}
partnersAdmin.get('/reports', finance, async (req, res) => res.json(await report(req.query)));
partnersAdmin.get('/reports.csv', finance, async (req, res) => {
  const r = await report(req.query);
  const table = ['marketers', 'countries', 'services', 'periods'].includes(req.query.table) ? req.query.table : 'marketers';
  const rows = { marketers: r.byMarketer, countries: r.byCountry, services: r.byService, periods: r.byPeriod }[table];
  const cur = (o) => Object.entries(o).map(([c, v]) => `${c} ${v.toFixed(2)}`).join('; ');
  await audit(req, 'export', 'partner_report', null, `Exported the marketers report (${table}, ${r.from} to ${r.to})`);
  sendCsv(res, `marketers-report-${table}`, [{ marketers: 'Marketer', countries: 'Country', services: 'Service', periods: r.period[0].toUpperCase() + r.period.slice(1) }[table], ...(table === 'marketers' ? ['Country'] : []), 'Leads', 'Qualified', 'Won', 'Conversion %', 'Projects', 'Project revenue', 'Commission generated', 'Commission paid'],
    rows.map((x) => [table === 'marketers' ? x.name : x.key, ...(table === 'marketers' ? [x.country] : []), x.leads, x.qualified, x.won, x.conversion ?? '', x.projects, cur(x.revenue), cur(x.commission), cur(x.paid)]));
});

/* ---------- marketing resources ---------- */
const RES_FIELDS = {
  category: { type: 'enum', values: RESOURCE_CATEGORIES, required: true }, title: { type: 'text', min: 2, max: 150, required: true }, description: { type: 'long', max: 1000 },
  body: { type: 'long', max: 20000 }, link: { type: 'text', max: 500 }, active: { type: 'bool' }, sort: { type: 'int', min: 0, max: 1000 },
};
const linkOk = (s) => !s || /^\/[^\s]*$/.test(s) || /^https:\/\/[^\s<>"]+$/i.test(s);
partnersAdmin.get('/resources', staff, async (_req, res) => {
  const rows = await db.rows('SELECT * FROM partner_resources ORDER BY sort, category, title');
  const files = await filesOf('resource', rows.map((r) => r.id));
  res.json({ categories: RESOURCE_CATEGORIES, rows: rows.map((r) => ({ ...r, files: files.filter((f) => f.owner_id === r.id) })) });
});
partnersAdmin.post('/resources', staff, async (req, res) => {
  const d = clean(req.body, RES_FIELDS);
  if (!linkOk(d.link)) throw bad('Check the link', { link: 'A page of this site like /success-stories, or https://…' });
  const r = await db.one('INSERT INTO partner_resources (category, title, description, body, link, active, sort, created_by) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *',
    [d.category, d.title, d.description, d.body, d.link, d.active, d.sort || 0, req.user.id]);
  await audit(req, 'create', 'partner_resource', r.id, `Added marketing resource ${r.title}`);
  res.status(201).json({ ...r, files: [] });
});
partnersAdmin.put('/resources/:id', staff, async (req, res) => {
  const d = clean(req.body, RES_FIELDS);
  if (!linkOk(d.link)) throw bad('Check the link', { link: 'A page of this site like /success-stories, or https://…' });
  const r = await db.one('UPDATE partner_resources SET category = $2, title = $3, description = $4, body = $5, link = $6, active = $7, sort = $8, updated_at = now() WHERE id = $1 RETURNING *',
    [id(req), d.category, d.title, d.description, d.body, d.link, d.active, d.sort || 0]);
  if (!r) throw notFound();
  await audit(req, 'update', 'partner_resource', r.id, `Updated marketing resource ${r.title}`);
  res.json(r);
});
partnersAdmin.delete('/resources/:id', staff, async (req, res) => {
  const r = await db.one('DELETE FROM partner_resources WHERE id = $1 RETURNING *', [id(req)]);
  if (!r) throw notFound();
  for (const f of await db.rows("DELETE FROM partner_files WHERE owner_kind = 'resource' AND owner_id = $1 RETURNING file", [r.id])) await removeFile(PARTNER_FILE_DIR, f.file);
  await audit(req, 'delete', 'partner_resource', r.id, `Deleted marketing resource ${r.title}`);
  res.status(204).end();
});
partnersAdmin.post('/resources/:id/files', staff, partnerUpload, async (req, res) => {
  const r = await db.one('SELECT id, title FROM partner_resources WHERE id = $1', [id(req)]);
  if (!r) throw notFound();
  const f = await saveFile(req.file, 'resource', r.id, { userId: req.user.id });
  await audit(req, 'create', 'partner_resource', r.id, `${r.title}: added ${f.name}`);
  res.status(201).json(f);
});

/* ---------- follow-up automation: what is due ---------- */
export async function dueLists() {
  const [review, followups, meetings, tickets] = await Promise.all([
    db.rows(`SELECT l.id, l.lead_no, l.client_name, l.status, l.created_at, m.name AS marketer FROM partner_leads l LEFT JOIN marketers m ON m.id = l.marketer_id
      WHERE l.status IN ('new', 'under_review') AND l.created_at < now() - interval '1 day' ORDER BY l.created_at LIMIT 50`),
    db.rows(`SELECT l.id, l.lead_no, l.client_name, l.status, l.follow_up_on, u.name AS assigned_name FROM partner_leads l LEFT JOIN users u ON u.id = l.assigned_to
      WHERE l.follow_up_on <= CURRENT_DATE AND l.status = ANY('{${OPEN_LEAD.join(',')}}') ORDER BY l.follow_up_on LIMIT 50`),
    db.rows(`SELECT l.id, l.lead_no, l.client_name, l.meeting_at, u.name AS assigned_name FROM partner_leads l LEFT JOIN users u ON u.id = l.assigned_to
      WHERE l.meeting_at BETWEEN now() AND now() + interval '2 days' ORDER BY l.meeting_at LIMIT 50`),
    db.rows("SELECT t.id, t.ticket_no, t.subject, t.updated_at, m.name AS marketer FROM partner_tickets t JOIN marketers m ON m.id = t.marketer_id WHERE t.status = 'open' ORDER BY t.updated_at LIMIT 50"),
  ]);
  const counts = await db.one(`SELECT (SELECT count(*)::int FROM partner_commissions WHERE status = 'pending') AS commissions,
    (SELECT count(*)::int FROM partner_payouts WHERE status IN ('requested', 'approved')) AS payouts, (SELECT count(*)::int FROM marketers WHERE status = 'pending') AS applications`);
  return { review, followups, meetings, tickets, counts };
}
partnersAdmin.get('/automation', staff, async (_req, res) => {
  const s = await getSettings();
  res.json({ ...(await dueLists()), settings: { staffReminders: s.partners.staffReminders, emailMarketers: s.partners.emailMarketers } });
});

/* ---------- support tickets ---------- */
partnersAdmin.get('/tickets', staff, async (req, res) => {
  const args = []; let w = '';
  if (['open', 'answered', 'closed'].includes(req.query.status)) { args.push(req.query.status); w = 'WHERE t.status = $1'; }
  res.json(await db.rows(`SELECT t.*, m.name AS marketer, m.code AS marketer_code, (SELECT count(*)::int FROM partner_ticket_messages x WHERE x.ticket_id = t.id) AS messages
    FROM partner_tickets t JOIN marketers m ON m.id = t.marketer_id ${w} ORDER BY t.status = 'open' DESC, t.updated_at DESC LIMIT 300`, args));
});
partnersAdmin.get('/tickets/:id', staff, async (req, res) => {
  const t = await db.one('SELECT t.*, m.name AS marketer, m.code AS marketer_code, m.email AS marketer_email FROM partner_tickets t JOIN marketers m ON m.id = t.marketer_id WHERE t.id = $1', [id(req)]);
  if (!t) throw notFound();
  const messages = await db.rows('SELECT x.*, u.name AS user_name FROM partner_ticket_messages x LEFT JOIN users u ON u.id = x.user_id WHERE x.ticket_id = $1 ORDER BY x.created_at', [t.id]);
  res.json({ ...t, messages });
});
partnersAdmin.post('/tickets/:id/reply', staff, async (req, res) => {
  const { body } = clean(req.body, { body: { type: 'long', min: 2, max: 5000, required: true } });
  const t = await db.one("UPDATE partner_tickets SET status = 'answered', updated_at = now() WHERE id = $1 AND status <> 'closed' RETURNING *", [id(req)]);
  if (!t) throw bad('This ticket is closed');
  await db.query('INSERT INTO partner_ticket_messages (ticket_id, user_id, body) VALUES ($1, $2, $3)', [t.id, req.user.id, body]);
  await audit(req, 'reply', 'partner_ticket', t.id, `Replied to ${t.ticket_no}`);
  await notify(t.marketer_id, `Reply on ${t.ticket_no}: ${t.subject}`, body.slice(0, 500), `/support/${t.id}`);
  res.status(201).json({ ok: true });
});
partnersAdmin.post('/tickets/:id/status', staff, async (req, res) => {
  const d = clean(req.body, { status: { type: 'enum', values: ['open', 'answered', 'closed'], required: true } });
  const t = await db.one('UPDATE partner_tickets SET status = $2, updated_at = now() WHERE id = $1 RETURNING *', [id(req), d.status]);
  if (!t) throw notFound();
  await audit(req, 'update', 'partner_ticket', t.id, `${t.ticket_no} → ${d.status}`);
  res.json(t);
});

/* ---------- fraud and activity log (finance) ---------- */
partnersAdmin.get('/activity', finance, async (req, res) => {
  const { page: p, size, offset } = page(req.query);
  const args = []; const w = [];
  if (req.query.flag === '1') w.push('a.flag AND NOT a.reviewed');
  if (Number(req.query.marketer)) { args.push(Number(req.query.marketer)); w.push(`a.marketer_id = $${args.length}`); }
  const where = w.length ? `WHERE ${w.join(' AND ')}` : '';
  const total = Number((await db.one(`SELECT count(*)::int AS n FROM partner_activity a ${where}`, args)).n);
  const rows = await db.rows(`SELECT a.*, m.name AS marketer, m.code AS marketer_code FROM partner_activity a LEFT JOIN marketers m ON m.id = a.marketer_id ${where} ORDER BY a.created_at DESC LIMIT ${size} OFFSET ${offset}`, args);
  const staffLog = await db.rows("SELECT user_name, action, entity, summary, created_at FROM audit_log WHERE entity LIKE 'partner%' OR entity = 'marketer' ORDER BY created_at DESC LIMIT 50");
  res.json({ rows, total, page: p, size, staff: staffLog });
});
partnersAdmin.post('/activity/:id/reviewed', finance, async (req, res) => {
  const a = await db.one('UPDATE partner_activity SET reviewed = TRUE WHERE id = $1 RETURNING *', [id(req)]);
  if (!a) throw notFound();
  await audit(req, 'review', 'partner_activity', a.id, `Reviewed flag: ${a.summary.slice(0, 200)}`);
  res.json(a);
});

/* ---------- daily reminders: staff email, and a note to marketers about tomorrow's meetings ---------- */
export async function runPartnerReminders({ now = Date.now(), force = false } = {}) {
  const s = await getSettings();
  const day = new Date(now).toLocaleDateString('en-CA', { timeZone: 'Europe/London' });
  const hour = Number(new Date(now).toLocaleString('en-GB', { timeZone: 'Europe/London', hour: '2-digit', hourCycle: 'h23' }));
  if (!force && (!s.partners.staffReminders || hour < (s.automation.digestHour || 8))) return { sent: false };
  const claimed = await db.one(`INSERT INTO job_runs (name, last_day) VALUES ('partner-reminders', $1) ON CONFLICT (name) DO UPDATE SET last_day = EXCLUDED.last_day
    WHERE job_runs.last_day < EXCLUDED.last_day RETURNING name`, [day]);
  if (!claimed && !force) return { sent: false };
  // meetings in the next 24 hours: tell the marketer once
  const soon = await db.rows(`SELECT l.id, l.lead_no, l.client_name, l.meeting_at, l.marketer_id FROM partner_leads l WHERE l.marketer_id IS NOT NULL AND l.meeting_at BETWEEN now() AND now() + interval '1 day'
    AND NOT EXISTS (SELECT 1 FROM partner_lead_events e WHERE e.lead_id = l.id AND e.kind = 'meeting_reminder' AND e.created_at > now() - interval '1 day')`);
  for (const l of soon) {
    await notify(l.marketer_id, `Meeting with ${l.client_name} soon`, `${l.lead_no}: ${new Date(l.meeting_at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/London' })} (UK time).`, `/leads/${l.id}`, { email: false });
    await db.query("INSERT INTO partner_lead_events (lead_id, kind, body, internal) VALUES ($1, 'meeting_reminder', 'Reminder sent to the marketer', TRUE)", [l.id]);
  }
  const d = await dueLists();
  const parts = [];
  if (d.counts.applications) parts.push(`${d.counts.applications} marketer application(s) waiting`);
  if (d.review.length) parts.push(`Leads waiting for review more than a day:\n${d.review.map((l) => `- ${l.lead_no} ${l.client_name} (${l.marketer || 'no marketer'})`).join('\n')}`);
  if (d.followups.length) parts.push(`Follow-ups due:\n${d.followups.map((l) => `- ${l.lead_no} ${l.client_name}, due ${l.follow_up_on}${l.assigned_name ? `, ${l.assigned_name}` : ''}`).join('\n')}`);
  if (d.meetings.length) parts.push(`Client meetings in the next 2 days (UK time):\n${d.meetings.map((l) => `- ${l.lead_no} ${l.client_name}, ${new Date(l.meeting_at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/London' })}`).join('\n')}`);
  if (d.counts.commissions) parts.push(`${d.counts.commissions} commission line(s) waiting for approval`);
  if (d.counts.payouts) parts.push(`${d.counts.payouts} payout request(s) open`);
  if (d.tickets.length) parts.push(`${d.tickets.length} support ticket(s) waiting for a reply`);
  if (!parts.length) return { sent: false, empty: true, meetings: soon.length };
  const to = s.partners.notifyEmail || s.booking.notifyEmail || s.company.email;
  const sent = await sendMail({ to, subject: `Marketers: ${parts.length} thing(s) to do today`, text: `Good morning,\n\n${parts.join('\n\n')}\n\nOpen: ${config.siteUrl}/admin/marketers\n` }).then(() => true, () => false);
  return { sent, meetings: soon.length };
}
partnersAdmin.post('/automation/run', finance, async (req, res) => {
  const r = await runPartnerReminders({ force: true });
  await audit(req, 'update', 'partner_automation', null, 'Ran the marketer reminders by hand');
  res.json(r);
});
