/* Business growth suite: social post planner, campaign links, month-by-month growth report,
   uptime, CSV exports of contacts and clients, the morning digest preview, and the files Google
   Search Console and Bing Webmaster Tools look for to confirm the site is ours. */
import { Router } from 'express';
import { db } from '../db.js';
import { audit } from '../audit.js';
import { requireAccess } from '../auth.js';
import { config } from '../config.js';
import { bad, clean, notFound, page } from '../util.js';
import { getSettings } from './settings.js';
import { totals } from './clients.js';
import { digestContent, runDigest, UPTIME_TARGETS } from '../automation.js';

const id = (req) => Number(req.params.id) || 0;
// a leading quote stops spreadsheet apps from running cell text as a formula
const cell = (v) => { let s = v == null ? '' : String(v); if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; return `"${s.replace(/"/g, '""')}"`; };
function sendCsv(res, name, head, rows) {
  res.set('Content-Type', 'text/csv; charset=utf-8');
  res.set('Content-Disposition', `attachment; filename="${name}-${new Date().toISOString().slice(0, 10)}.csv"`);
  res.send(`\uFEFF${[head.map(cell).join(','), ...rows.map((r) => r.map(cell).join(','))].join('\r\n')}`);
}

/* ---------- public: site-ownership checks ---------- */
export const suitePublic = Router();
// Google's HTML-file method: /google<code>.html must answer "google-site-verification: google<code>.html"
suitePublic.get('/verify/google/:file', async (req, res) => {
  const s = await getSettings();
  if (!s.tracking.googleFile || req.params.file !== s.tracking.googleFile) throw notFound();
  res.type('text/html').set('Cache-Control', 'no-store').send(`google-site-verification: ${s.tracking.googleFile}`);
});
suitePublic.get('/verify/bing', async (_req, res) => {
  const s = await getSettings();
  if (!s.tracking.bingCode) throw notFound();
  res.type('application/xml').set('Cache-Control', 'no-store').send(`<?xml version="1.0"?>\n<users>\n\t<user>${s.tracking.bingCode}</user>\n</users>\n`);
});

export const suiteAdmin = Router();

/* ---------- CSV exports (mounted before the contacts and clients routes) ---------- */
suiteAdmin.get('/marketing/contacts/export.csv', requireAccess('marketing'), async (req, res) => {
  const rows = await db.rows('SELECT email, name, company, website, tags, source, status, created_at, unsubscribed_at FROM contacts ORDER BY created_at DESC LIMIT 20000');
  await audit(req, 'export', 'contact', null, `Exported ${rows.length} contacts`);
  sendCsv(res, 'contacts', ['Email', 'Name', 'Company', 'Website', 'Tags', 'Source', 'Status', 'Added', 'Unsubscribed'],
    rows.map((r) => [r.email, r.name, r.company, r.website, (r.tags || []).join('; '), r.source, r.status, new Date(r.created_at).toISOString().slice(0, 10), r.unsubscribed_at ? new Date(r.unsubscribed_at).toISOString().slice(0, 10) : '']));
});
suiteAdmin.get('/clients/export.csv', requireAccess('clients'), async (req, res) => {
  const rows = await db.rows(`SELECT c.*, (SELECT count(*)::int FROM invoices i WHERE i.client_id = c.id AND i.status = 'paid') AS paid_invoices
    FROM clients c ORDER BY c.created_at DESC LIMIT 20000`);
  const inv = await db.rows("SELECT client_id, items, vat_rate FROM invoices WHERE status = 'paid'");
  const paid = new Map();
  for (const i of inv) paid.set(i.client_id, (paid.get(i.client_id) || 0) + totals(i.items, i.vat_rate).total);
  await audit(req, 'export', 'client', null, `Exported ${rows.length} clients`);
  sendCsv(res, 'clients', ['Name', 'Company', 'Email', 'Phone', 'Address', 'VAT number', 'Portal open', 'Paid invoices', 'Paid total (GBP)', 'Added', 'Notes'],
    rows.map((r) => [r.name, r.company, r.email, r.phone, r.address, r.vat_number, r.portal_on ? 'yes' : 'no', r.paid_invoices, ((paid.get(r.id) || 0) / 100).toFixed(2), new Date(r.created_at).toISOString().slice(0, 10), r.notes]));
});

/* ---------- social post planner ---------- */
const social = Router();
social.use(requireAccess('marketing'));
const LIMITS = { linkedin: 3000, facebook: 5000, instagram: 2200, x: 280, other: 5000 };
const SOCIAL_FIELDS = {
  platform: { type: 'enum', values: Object.keys(LIMITS), required: true }, body: { type: 'long', min: 2, max: 5000, required: true },
  link: { type: 'text', max: 500 }, image: { type: 'image' }, plan_on: { type: 'date' }, status: { type: 'enum', values: ['idea', 'ready', 'posted'] },
  post_url: { type: 'url' }, notes: { type: 'long', max: 2000 },
};
function checkPost(d) {
  if (d.body.length > LIMITS[d.platform]) throw bad('Too long for this network', { body: `At most ${LIMITS[d.platform]} characters on ${d.platform === 'x' ? 'X' : d.platform}` });
  if (d.link && !/^\/[^\s]*$/.test(d.link) && !/^https:\/\/[^\s<>"]+$/i.test(d.link)) throw bad('Check the link', { link: 'A page of this site like /book, or a full https:// link' });
}
social.get('/', async (req, res) => {
  const month = /^\d{4}-\d{2}$/.test(req.query.month || '') ? req.query.month : new Date().toISOString().slice(0, 7);
  const rows = await db.rows(`SELECT p.*, u.name AS author FROM social_posts p LEFT JOIN users u ON u.id = p.created_by
    WHERE (p.plan_on >= ($1 || '-01')::date AND p.plan_on < ($1 || '-01')::date + interval '1 month') OR (p.plan_on IS NULL AND p.status <> 'posted')
    ORDER BY p.plan_on NULLS FIRST, p.id`, [month]);
  const stats = await db.rows(`SELECT platform, count(*) FILTER (WHERE status = 'posted')::int AS posted, count(*) FILTER (WHERE status <> 'posted')::int AS planned
    FROM social_posts WHERE plan_on >= ($1 || '-01')::date AND plan_on < ($1 || '-01')::date + interval '1 month' GROUP BY platform`, [month]);
  res.json({ month, rows, stats, limits: LIMITS });
});
social.post('/', async (req, res) => {
  const d = clean(req.body, SOCIAL_FIELDS); checkPost(d);
  const p = await db.one(`INSERT INTO social_posts (platform, body, link, image, plan_on, status, post_url, notes, created_by, posted_at)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9, CASE WHEN $6 = 'posted' THEN now() END) RETURNING *`,
  [d.platform, d.body, d.link, d.image || null, d.plan_on, d.status || 'idea', d.post_url, d.notes, req.user.id]);
  res.status(201).json(p);
});
social.put('/:id', async (req, res) => {
  const d = clean(req.body, SOCIAL_FIELDS); checkPost(d);
  const p = await db.one(`UPDATE social_posts SET platform = $2, body = $3, link = $4, image = $5, plan_on = $6, status = $7, post_url = $8, notes = $9,
    posted_at = CASE WHEN $7 = 'posted' THEN coalesce(posted_at, now()) ELSE NULL END, updated_at = now() WHERE id = $1 RETURNING *`,
  [id(req), d.platform, d.body, d.link, d.image || null, d.plan_on, d.status || 'idea', d.post_url, d.notes]);
  if (!p) throw notFound();
  res.json(p);
});
social.delete('/:id', async (req, res) => {
  if (!(await db.one('DELETE FROM social_posts WHERE id = $1 RETURNING id', [id(req)]))) throw notFound();
  res.status(204).end();
});
suiteAdmin.use('/social', social);

/* ---------- campaign links ---------- */
const links = Router();
links.use(requireAccess('marketing'));
const slugish = (s) => String(s || '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const LINK_FIELDS = {
  name: { type: 'text', min: 2, max: 100, required: true }, target: { type: 'text', max: 300, required: true },
  source: { type: 'text', max: 40, required: true }, medium: { type: 'text', max: 40, required: true }, campaign: { type: 'text', max: 60, required: true }, content: { type: 'text', max: 60 },
};
export const taggedUrl = (l) => {
  const u = new URL(l.target, config.siteUrl);
  u.searchParams.set('utm_source', l.source); u.searchParams.set('utm_medium', l.medium); u.searchParams.set('utm_campaign', l.campaign);
  if (l.content) u.searchParams.set('utm_content', l.content);
  return u.toString();
};
links.get('/', async (_req, res) => {
  const rows = await db.rows('SELECT * FROM campaign_links ORDER BY created_at DESC LIMIT 300');
  const results = await db.rows(`SELECT utm->>'utm_campaign' AS campaign, utm->>'utm_source' AS source, count(*)::int AS leads,
      count(*) FILTER (WHERE status = 'won')::int AS won, coalesce(sum(value_gbp) FILTER (WHERE status = 'won'), 0)::int AS won_value
    FROM enquiries WHERE status <> 'spam' AND utm ? 'utm_campaign' GROUP BY 1, 2`);
  const key = (c, s) => `${c}|${s}`;
  const by = new Map(results.map((r) => [key(r.campaign, r.source), r]));
  res.json(rows.map((l) => ({ ...l, url: taggedUrl(l), ...(by.get(key(l.campaign, l.source)) || { leads: 0, won: 0, won_value: 0 }) })));
});
links.post('/', async (req, res) => {
  const d = clean(req.body, LINK_FIELDS);
  if (!/^\/[^\s]*$/.test(d.target)) throw bad('Check the page', { target: 'A page of this site, starting with /, like /book' });
  for (const k of ['source', 'medium', 'campaign', 'content']) d[k] = slugish(d[k]);
  if (!d.source || !d.medium || !d.campaign) throw bad('Fill in source, medium and campaign with letters or numbers');
  const l = await db.one('INSERT INTO campaign_links (name, target, source, medium, campaign, content, created_by) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *',
    [d.name, d.target, d.source, d.medium, d.campaign, d.content, req.user.id]);
  res.status(201).json({ ...l, url: taggedUrl(l), leads: 0, won: 0, won_value: 0 });
});
links.delete('/:id', async (req, res) => {
  if (!(await db.one('DELETE FROM campaign_links WHERE id = $1 RETURNING id', [id(req)]))) throw notFound();
  res.status(204).end();
});
suiteAdmin.use('/campaign-links', links);

/* ---------- growth report: the last N months, month by month ---------- */
async function growthReport(months) {
  const series = await db.rows(`SELECT to_char(m, 'YYYY-MM') AS month FROM generate_series(date_trunc('month', now()) - make_interval(months => $1::int - 1), date_trunc('month', now()), interval '1 month') m ORDER BY m`, [months]);
  const from = `${series[0].month}-01`;
  const byMonth = async (sql, args = []) => new Map((await db.rows(sql, [from, ...args])).map((r) => [r.month, r]));
  const [visits, leads, clients, subs, mail, wa, social] = await Promise.all([
    byMonth("SELECT to_char(day, 'YYYY-MM') AS month, sum(views)::int AS n FROM page_views WHERE day >= $1::date GROUP BY 1"),
    byMonth(`SELECT to_char(created_at AT TIME ZONE 'Europe/London', 'YYYY-MM') AS month, count(*)::int AS leads,
        count(*) FILTER (WHERE status = 'won')::int AS won, coalesce(sum(value_gbp) FILTER (WHERE status = 'won'), 0)::int AS won_value
      FROM enquiries WHERE status <> 'spam' AND created_at >= $1::date GROUP BY 1`),
    byMonth("SELECT to_char(created_at, 'YYYY-MM') AS month, count(*)::int AS n FROM clients WHERE created_at >= $1::date GROUP BY 1"),
    byMonth("SELECT to_char(consent_at, 'YYYY-MM') AS month, count(*)::int AS n FROM contacts WHERE consent_at >= $1::date AND tags ? 'newsletter' GROUP BY 1"),
    byMonth("SELECT to_char(sent_at, 'YYYY-MM') AS month, count(*)::int AS sent, count(*) FILTER (WHERE clicks > 0)::int AS clicked FROM campaign_sends WHERE status = 'sent' AND sent_at >= $1::date GROUP BY 1"),
    byMonth("SELECT to_char(created_at, 'YYYY-MM') AS month, count(*)::int AS n FROM wa_messages WHERE created_at >= $1::date GROUP BY 1"),
    byMonth("SELECT to_char(posted_at, 'YYYY-MM') AS month, count(*)::int AS n FROM social_posts WHERE status = 'posted' AND posted_at >= $1::date GROUP BY 1"),
  ]);
  const money = new Map();
  for (const i of await db.rows("SELECT issue_date, paid_at, status, items, vat_rate FROM invoices WHERE status IN ('sent', 'paid') AND (issue_date >= $1::date OR paid_at >= $1::date)", [from])) {
    const total = totals(i.items, i.vat_rate).total;
    const im = String(i.issue_date instanceof Date ? i.issue_date.toISOString() : i.issue_date).slice(0, 7);
    if (money.has(im) || im >= series[0].month) { const m = money.get(im) || { invoiced: 0, paid: 0 }; m.invoiced += total; money.set(im, m); }
    if (i.status === 'paid' && i.paid_at) { const pm = new Date(i.paid_at).toISOString().slice(0, 7); const m = money.get(pm) || { invoiced: 0, paid: 0 }; m.paid += total; money.set(pm, m); }
  }
  const rows = series.map(({ month }) => {
    const l = leads.get(month) || {};
    const m = money.get(month) || { invoiced: 0, paid: 0 };
    const v = visits.get(month)?.n || 0;
    return {
      month, visits: v, leads: l.leads || 0, leadRate: v ? Math.round(((l.leads || 0) / v) * 1000) / 10 : null,
      won: l.won || 0, winRate: l.leads ? Math.round(((l.won || 0) / l.leads) * 100) : null, wonValue: l.won_value || 0,
      invoiced: Math.round(m.invoiced) / 100, paid: Math.round(m.paid) / 100, newClients: clients.get(month)?.n || 0,
      subscribers: subs.get(month)?.n || 0, emailsSent: mail.get(month)?.sent || 0, emailsClicked: mail.get(month)?.clicked || 0,
      whatsapp: wa.get(month)?.n || 0, socialPosts: social.get(month)?.n || 0,
    };
  });
  const channels = await db.rows(`SELECT coalesce(nullif(source, ''), 'Not recorded') AS source, count(*)::int AS leads, count(*) FILTER (WHERE status = 'won')::int AS won,
      coalesce(sum(value_gbp) FILTER (WHERE status = 'won'), 0)::int AS won_value
    FROM enquiries WHERE status <> 'spam' AND created_at >= $1::date GROUP BY 1 ORDER BY 2 DESC`, [from]);
  const sum = (k) => rows.reduce((n, r) => n + (r[k] || 0), 0);
  const totalsRow = { visits: sum('visits'), leads: sum('leads'), won: sum('won'), wonValue: sum('wonValue'), invoiced: Math.round(sum('invoiced') * 100) / 100, paid: Math.round(sum('paid') * 100) / 100, newClients: sum('newClients'), subscribers: sum('subscribers'), emailsSent: sum('emailsSent'), emailsClicked: sum('emailsClicked'), whatsapp: sum('whatsapp'), socialPosts: sum('socialPosts') };
  return { months, rows, totals: totalsRow, channels };
}
const monthsOf = (q) => Math.min(24, Math.max(3, Number(q.months) || 12));
suiteAdmin.get('/reports/growth', requireAccess('analytics'), async (req, res) => res.json(await growthReport(monthsOf(req.query))));
suiteAdmin.get('/reports/growth.csv', requireAccess('analytics'), async (req, res) => {
  const r = await growthReport(monthsOf(req.query));
  await audit(req, 'export', 'report', null, `Exported the growth report (${r.months} months)`);
  sendCsv(res, 'growth-report', ['Month', 'Website visits', 'Leads', 'Leads per 100 visits', 'Won deals', 'Win rate %', 'Won value (GBP)', 'Invoiced (GBP)', 'Paid (GBP)', 'New clients', 'Newsletter sign-ups', 'Emails sent', 'Emails clicked', 'WhatsApp messages', 'Social posts'],
    r.rows.map((x) => [x.month, x.visits, x.leads, x.leadRate ?? '', x.won, x.winRate ?? '', x.wonValue, x.invoiced.toFixed(2), x.paid.toFixed(2), x.newClients, x.subscribers, x.emailsSent, x.emailsClicked, x.whatsapp, x.socialPosts]));
});

/* ---------- uptime ---------- */
suiteAdmin.get('/uptime', requireAccess('analytics'), async (_req, res) => {
  const targets = await Promise.all(UPTIME_TARGETS().map(async ([target, url]) => {
    const [stats, last, state, incidents] = await Promise.all([
      db.one(`SELECT count(*)::int AS checks, count(*) FILTER (WHERE ok)::int AS up, round(avg(ms) FILTER (WHERE ok))::int AS avg_ms
        FROM uptime_checks WHERE target = $1 AND checked_at > now() - interval '30 days'`, [target]),
      db.one('SELECT ok, status, ms, error, checked_at FROM uptime_checks WHERE target = $1 ORDER BY checked_at DESC LIMIT 1', [target]),
      db.one('SELECT fails, down_since FROM uptime_state WHERE target = $1', [target]),
      db.rows("SELECT checked_at, error FROM uptime_checks WHERE target = $1 AND NOT ok AND checked_at > now() - interval '30 days' ORDER BY checked_at DESC LIMIT 10", [target]),
    ]);
    return { target, url, ...stats, uptime: stats.checks ? Math.round((stats.up / stats.checks) * 10000) / 100 : null, last, downSince: state?.down_since || null, incidents };
  }));
  const s = await getSettings();
  res.json({ on: s.automation.uptimeOn, targets });
});

/* ---------- morning digest: see what it would say, or send it now ---------- */
suiteAdmin.get('/digest/preview', requireAccess('enquiries'), async (_req, res) => res.json(await digestContent()));
suiteAdmin.post('/digest/send', requireAccess('settings'), async (req, res) => {
  const r = await runDigest({ force: true });
  await audit(req, 'update', 'settings', 'automation', 'Sent the morning digest by hand');
  res.json(r);
});

export { growthReport };
