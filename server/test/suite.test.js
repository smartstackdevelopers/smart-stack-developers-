/* Business growth suite: GA4 and site-ownership settings, the contact form thank-you, CSV
   exports, social planner, campaign links, the growth report, the morning digest and uptime. */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';

process.env.DEV_DATA_DIR = 'memory://';
process.env.MAIL_TRANSPORT = 'json';

const { db } = await import('../src/db.js');
const { migrate } = await import('../src/migrate.js');
const { hashPassword } = await import('../src/auth.js');
const { createApp } = await import('../src/app.js');
const { outbox } = await import('../src/mailer.js');
const { runDigest, digestContent, checkUptime } = await import('../src/automation.js');

const ORIGIN = 'http://localhost:5190';
const pw = `t${randomBytes(9).toString('hex')}9`; // made up for this run only
let server; let base;
const jar = {};
async function call(who, method, path, body, extra = {}) {
  const h = { origin: ORIGIN, 'x-requested-with': 'ss-admin', ...extra };
  if (jar[who]) h.cookie = jar[who];
  if (body) h['content-type'] = 'application/json';
  const r = await fetch(base + path, { method, headers: h, body: body ? JSON.stringify(body) : undefined });
  const set = r.headers.get('set-cookie');
  if (set) jar[who] = set.split(';')[0];
  const text = await r.text();
  let json; try { json = JSON.parse(text); } catch { json = text; }
  return { status: r.status, json, type: r.headers.get('content-type') || '' };
}
const to = (m) => String(m.to?.address || m.to);
const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });
const AUTO = { ackOn: true, ackText: 'Thanks, we will reply within one business day.', digestOn: true, digestTo: 'team@example.test', digestHour: 8, uptimeOn: true, uptimeTo: 'ops@example.test' };

before(async () => {
  await migrate({ log: () => {} });
  const h = await hashPassword(pw);
  await db.query("INSERT INTO users (email, name, role, password_hash) VALUES ('boss@example.test', 'Boss', 'super_admin', $1), ('sales@example.test', 'Sam Sales', 'sales', $1), ('ed@example.test', 'Eddie', 'editor', $1)", [h]);
  server = createApp().listen(0);
  base = `http://127.0.0.1:${server.address().port}/api/v1`;
  for (const [who, email] of [['boss', 'boss@example.test'], ['sales', 'sales@example.test'], ['ed', 'ed@example.test']]) {
    assert.equal((await call(who, 'POST', '/admin/auth/login', { email, password: pw })).status, 200);
  }
  await call('boss', 'PUT', '/admin/marketing/mail-settings', { host: 'smtp.example.test', port: 465, user: 'u', fromEmail: 'info@example.test', fromName: 'Smart Stack', dailyLimit: 100, gapSeconds: 5, footer: 'Smart Stack Developers Ltd', workHours: false, password: `x${randomBytes(6).toString('hex')}` });
  assert.equal((await call('boss', 'PUT', '/admin/settings/automation', AUTO)).status, 200);
});
after(async () => { server.close(); await db.close(); });

test('GA4 and site-ownership codes: checked, shown to the site, and answered at the right file names', async () => {
  assert.equal((await call('boss', 'PUT', '/admin/settings/tracking', { ga4Id: 'UA-1234', googleFile: '', bingCode: '' })).status, 422);
  assert.equal((await call('boss', 'PUT', '/admin/settings/tracking', { ga4Id: '', googleFile: 'evil.html', bingCode: '' })).status, 422);
  assert.equal((await call('sales', 'PUT', '/admin/settings/tracking', { ga4Id: 'G-ABCD1234' })).status, 403);
  assert.equal((await call('anon', 'GET', '/public/verify/google/google0123456789abcdef.html')).status, 404, 'nothing until a code is saved');
  assert.equal((await call('anon', 'GET', '/public/verify/bing')).status, 404);

  const r = await call('boss', 'PUT', '/admin/settings/tracking', { ga4Id: ' g-abcd1234 ', googleFile: 'https://x.test/google0123456789abcdef.html', bingCode: '0123456789ABCDEF0123456789ABCDEF' });
  assert.equal(r.status, 200);
  assert.equal(r.json.tracking.ga4Id, 'G-ABCD1234');
  assert.equal(r.json.tracking.googleFile, 'google0123456789abcdef.html');
  assert.equal((await call('anon', 'GET', '/public/settings')).json.site.ga4, 'G-ABCD1234');

  const g = await call('anon', 'GET', '/public/verify/google/google0123456789abcdef.html');
  assert.equal(g.status, 200);
  assert.equal(g.json, 'google-site-verification: google0123456789abcdef.html');
  assert.equal((await call('anon', 'GET', '/public/verify/google/google999.html')).status, 404, 'only the saved file name answers');
  const b = await call('anon', 'GET', '/public/verify/bing');
  assert.match(b.type, /xml/);
  assert.match(b.json, /<user>0123456789ABCDEF0123456789ABCDEF<\/user>/);
});

test('contact form: the sender gets a thank-you (first name only), unless it is switched off', async () => {
  outbox.length = 0;
  const msg = { email: 'ann@example.test', message: 'We need a booking app.', service: 'Web', visit: { utm_source: 'linkedin', utm_medium: 'social', utm_campaign: 'spring-launch' } };
  assert.equal((await call('anon', 'POST', '/public/enquiries', { ...msg, name: 'Ann Lee' }, { 'x-client-ip': '10.0.0.1' })).status, 201);
  await wait(150);
  const ack = outbox.filter((m) => to(m) === 'ann@example.test');
  assert.equal(ack.length, 1);
  assert.match(ack[0].text, /^Hello Ann,\n\nThanks, we will reply within one business day\./);

  outbox.length = 0;
  await call('anon', 'POST', '/public/enquiries', { ...msg, email: 'bob@example.test', name: 'www.cheap-pills.test buy now' }, { 'x-client-ip': '10.0.0.2' });
  await wait(150);
  assert.match(outbox.find((m) => to(m) === 'bob@example.test').text, /^Hello there,/, 'a name that is not a name is not put in the email');

  await call('boss', 'PUT', '/admin/settings/automation', { ...AUTO, ackOn: false });
  outbox.length = 0;
  await call('anon', 'POST', '/public/enquiries', { ...msg, email: 'cy@example.test', name: 'Cy' }, { 'x-client-ip': '10.0.0.3' });
  await wait(150);
  assert.equal(outbox.filter((m) => to(m) === 'cy@example.test').length, 0);
  await call('boss', 'PUT', '/admin/settings/automation', AUTO);
  assert.equal((await call('boss', 'PUT', '/admin/settings/automation', { ...AUTO, ackText: 'hi' })).status, 422);
});

test('CSV exports of contacts and clients, for the right roles only', async () => {
  await call('sales', 'POST', '/admin/marketing/contacts', { email: 'csv@example.test', name: '=SUM(A1)', company: 'Acme' });
  await call('sales', 'POST', '/admin/clients', { name: 'Paid Client', company: 'Paid Ltd', email: 'pay@example.test' });
  const c = await call('sales', 'GET', '/admin/marketing/contacts/export.csv');
  assert.equal(c.status, 200);
  assert.match(c.type, /text\/csv/);
  assert.match(c.json, /"csv@example.test","'=SUM\(A1\)","Acme"/, 'formula-looking cells are made safe');
  assert.equal((await call('ed', 'GET', '/admin/marketing/contacts/export.csv')).status, 403);
  const k = await call('sales', 'GET', '/admin/clients/export.csv');
  assert.equal(k.status, 200);
  assert.match(k.json, /"Paid Client","Paid Ltd","pay@example.test"/);
  assert.equal((await call('ed', 'GET', '/admin/clients/export.csv')).status, 403);
  assert.equal((await call('sales', 'GET', '/admin/clients')).status, 200, 'the clients list still works');
});

test('social planner: per-network limits, month view, posted state', async () => {
  const month = new Date().toISOString().slice(0, 7);
  assert.equal((await call('ed', 'GET', '/admin/social')).status, 403);
  assert.equal((await call('sales', 'POST', '/admin/social', { platform: 'x', body: 'x'.repeat(281) })).status, 422);
  assert.equal((await call('sales', 'POST', '/admin/social', { platform: 'linkedin', body: 'Hello', link: 'javascript:alert(1)' })).status, 422);
  const p = await call('sales', 'POST', '/admin/social', { platform: 'linkedin', body: 'Our new guide on booking apps', link: '/insights', plan_on: `${month}-15`, status: 'ready' });
  assert.equal(p.status, 201);
  const idea = await call('sales', 'POST', '/admin/social', { platform: 'x', body: 'An idea for later' });
  assert.equal(idea.json.status, 'idea');
  const list = await call('sales', 'GET', `/admin/social?month=${month}`);
  assert.deepEqual(list.json.rows.map((r) => r.id).sort(), [p.json.id, idea.json.id].sort(), 'undated ideas show with the month');
  const posted = await call('sales', 'PUT', `/admin/social/${p.json.id}`, { ...p.json, status: 'posted', post_url: 'https://www.linkedin.com/feed/update/1' });
  assert.ok(posted.json.posted_at);
  const back = await call('sales', 'PUT', `/admin/social/${p.json.id}`, { ...posted.json, status: 'ready' });
  assert.equal(back.json.posted_at, null);
  await call('sales', 'PUT', `/admin/social/${p.json.id}`, { ...posted.json, status: 'posted' });
  assert.equal((await call('sales', 'DELETE', `/admin/social/${idea.json.id}`)).status, 204);
  assert.equal((await call('sales', 'DELETE', `/admin/social/${idea.json.id}`)).status, 404);
});

test('campaign links: tagged addresses and the leads they brought', async () => {
  assert.equal((await call('sales', 'POST', '/admin/campaign-links', { name: 'Bad', target: 'https://evil.test', source: 'a', medium: 'b', campaign: 'c' })).status, 422);
  const l = await call('sales', 'POST', '/admin/campaign-links', { name: 'Spring on LinkedIn', target: '/book', source: 'LinkedIn', medium: 'Social', campaign: 'Spring Launch', content: 'post 1' });
  assert.equal(l.status, 201);
  assert.equal(l.json.campaign, 'spring-launch');
  const u = new URL(l.json.url);
  assert.equal(u.pathname, '/book');
  assert.equal(u.searchParams.get('utm_source'), 'linkedin');
  assert.equal(u.searchParams.get('utm_content'), 'post-1');
  const list = await call('sales', 'GET', '/admin/campaign-links');
  assert.equal(list.json[0].leads, 3, 'the three test enquiries came from this campaign');
  assert.equal((await call('ed', 'GET', '/admin/campaign-links')).status, 403);
  assert.equal((await call('sales', 'DELETE', `/admin/campaign-links/${l.json.id}`)).status, 204);
});

test('growth report: 12 months, totals, channels, CSV', async () => {
  const [{ id }] = await db.rows("SELECT id FROM enquiries WHERE email = 'ann@example.test'");
  await db.query("UPDATE enquiries SET status = 'won', value_gbp = 4000 WHERE id = $1", [id]);
  await db.query("INSERT INTO page_views (day, path, views) VALUES (CURRENT_DATE, '/', 120) ON CONFLICT (day, path) DO UPDATE SET views = 120");
  const r = await call('ed', 'GET', '/admin/reports/growth');
  assert.equal(r.status, 200);
  assert.equal(r.json.rows.length, 12);
  const now = r.json.rows.at(-1);
  assert.equal(now.month, new Date().toISOString().slice(0, 7));
  assert.equal(now.visits, 120);
  assert.equal(now.leads, 3);
  assert.equal(now.won, 1);
  assert.equal(now.wonValue, 4000);
  assert.equal(now.leadRate, 2.5);
  assert.equal(now.socialPosts, 1);
  assert.equal(r.json.totals.leads, 3);
  assert.equal(r.json.channels.find((c) => c.leads === 3).won, 1);
  assert.equal((await call('ed', 'GET', '/admin/reports/growth?months=6')).json.rows.length, 6);
  const csv = await call('ed', 'GET', '/admin/reports/growth.csv');
  assert.match(csv.type, /text\/csv/);
  assert.match(csv.json, /"Month","Website visits","Leads"/);
  assert.equal((await call('anon', 'GET', '/admin/reports/growth')).status, 401);
});

test('morning digest: what is due, once a working day, not at weekends', async () => {
  await db.query("UPDATE enquiries SET follow_up_on = CURRENT_DATE - 1, status = 'contacted' WHERE email = 'bob@example.test'");
  await db.query("UPDATE enquiries SET created_at = now() - interval '2 days' WHERE email = 'cy@example.test'");
  const d = await digestContent();
  assert.equal(d.counts.due, 1);
  assert.equal(d.counts.stale, 1);
  assert.match(d.text, /Follow-ups due\n- www\.cheap-pills/);

  outbox.length = 0;
  const saturday = Date.parse('2027-01-02T10:00:00Z');
  assert.equal((await runDigest({ now: saturday })).sent, false);
  const early = Date.parse('2027-01-04T06:00:00Z'); // Monday, 6am in London
  assert.equal((await runDigest({ now: early })).sent, false);
  const monday = Date.parse('2027-01-04T09:00:00Z');
  assert.equal((await runDigest({ now: monday })).sent, true);
  assert.equal((await runDigest({ now: monday + 600000 })).sent, false, 'only once that day');
  const mail = outbox.filter((m) => to(m) === 'team@example.test');
  assert.equal(mail.length, 1);
  assert.match(mail[0].subject, /1 follow-up, 1 unanswered/);

  assert.equal((await call('sales', 'GET', '/admin/digest/preview')).json.counts.due, 1);
  assert.equal((await call('sales', 'POST', '/admin/digest/send')).status, 403);
  assert.equal((await call('boss', 'POST', '/admin/digest/send')).json.sent, true);
});

test('uptime: an alert after two failed checks, one when it is back, and the 30-day figure', async () => {
  outbox.length = 0;
  let up = false;
  const fetcher = async (url) => ({ status: up || url.endsWith('/health') ? 200 : 503 });
  await checkUptime({ fetcher });
  assert.equal(outbox.length, 0, 'one failure is not an alert');
  await checkUptime({ fetcher });
  assert.equal(outbox.length, 1);
  assert.equal(to(outbox[0]), 'ops@example.test');
  assert.match(outbox[0].subject, /^DOWN: Website/);
  await checkUptime({ fetcher });
  assert.equal(outbox.length, 1, 'no repeat while still down');
  up = true;
  await checkUptime({ fetcher });
  assert.equal(outbox.length, 2);
  assert.match(outbox[1].subject, /^Back up: Website/);
  await checkUptime({ fetcher: async () => { throw new Error('getaddrinfo ENOTFOUND'); } });

  const r = await call('ed', 'GET', '/admin/uptime');
  const web = r.json.targets.find((t) => t.target === 'Website');
  assert.equal(web.checks, 5);
  assert.equal(web.uptime, 20);
  assert.equal(r.json.targets.find((t) => t.target === 'API').uptime, 80);
  assert.equal(web.last.error, 'getaddrinfo ENOTFOUND');
});
