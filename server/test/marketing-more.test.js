/* Email marketing, part two: follow-ups, replies, click counting, website sign-up with
   confirmation, working hours, the blog newsletter draft, stats and "Interested" → Enquiries.
   Mail is not really sent here (MAIL_TRANSPORT=json keeps it in memory). */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const tmp = mkdtempSync(join(tmpdir(), 'ss-mk2-'));
process.env.DEV_DATA_DIR = 'memory://';
process.env.UPLOAD_DIR = tmp;
process.env.MAIL_TRANSPORT = 'json';

const { db } = await import('../src/db.js');
const { migrate } = await import('../src/migrate.js');
const { hashPassword } = await import('../src/auth.js');
const { createApp } = await import('../src/app.js');
const { tick } = await import('../src/campaigns.js');
const { outbox, inWorkHours } = await import('../src/mailer.js');

const ORIGIN = 'http://localhost:5190';
const pw = `t${randomBytes(9).toString('hex')}9`; // made up for this run only
let server; let base;
const jar = {};

async function call(who, method, path, body, { headers = {}, form } = {}) {
  const h = { origin: ORIGIN, 'x-requested-with': 'ss-admin', ...headers };
  if (jar[who]) h.cookie = jar[who];
  let payload;
  if (form) { h['content-type'] = 'application/x-www-form-urlencoded'; payload = form; }
  else if (body) { h['content-type'] = 'application/json'; payload = JSON.stringify(body); }
  const r = await fetch(base + path, { method, headers: h, body: payload, redirect: 'manual' });
  const set = r.headers.get('set-cookie');
  if (set) jar[who] = set.split(';')[0];
  const text = await r.text();
  let json; try { json = JSON.parse(text); } catch { json = text; }
  return { status: r.status, json, location: r.headers.get('location') };
}
const apiPath = (url) => url.slice(url.indexOf('/api/v1') + '/api/v1'.length);

before(async () => {
  await migrate({ log: () => {} });
  const h = await hashPassword(pw);
  await db.query("INSERT INTO users (email, name, role, password_hash) VALUES ('boss@example.test', 'Boss', 'super_admin', $1), ('sales@example.test', 'Sam Sales', 'sales', $1)", [h]);
  server = createApp().listen(0);
  base = `http://127.0.0.1:${server.address().port}/api/v1`;
  for (const [who, email] of [['boss', 'boss@example.test'], ['sales', 'sales@example.test']]) {
    assert.equal((await call(who, 'POST', '/admin/auth/login', { email, password: pw })).status, 200);
  }
  const s = await call('boss', 'PUT', '/admin/marketing/mail-settings', {
    host: 'smtp.resend.com', port: 465, user: 'resend', fromEmail: 'info@example.test', fromName: 'Smart Stack',
    dailyLimit: 100, gapSeconds: 5, footer: 'Smart Stack Developers Ltd, London', password: `re_${randomBytes(8).toString('hex')}`,
    signature: 'Sam Sales\nSmart Stack Developers', showLogo: true, workHours: true, workStart: 9, workEnd: 17,
  });
  assert.equal(s.status, 200);
  assert.equal(s.json.signature, 'Sam Sales\nSmart Stack Developers');
});
after(async () => { server.close(); await db.close(); rmSync(tmp, { recursive: true, force: true }); });

test('working hours are UK time, Monday to Friday', () => {
  const m = { workHours: true, workStart: 9, workEnd: 17 };
  assert.equal(inWorkHours(m, new Date('2026-12-21T10:00:00Z')), true, 'Monday morning (GMT)');
  assert.equal(inWorkHours(m, new Date('2026-12-21T17:30:00Z')), false, 'Monday evening');
  assert.equal(inWorkHours(m, new Date('2026-12-26T10:00:00Z')), false, 'Saturday');
  assert.equal(inWorkHours(m, new Date('2026-07-06T08:30:00Z')), true, '09:30 summer time');
  assert.equal(inWorkHours(m, new Date('2026-07-06T16:30:00Z')), false, '17:30 summer time');
  assert.equal(inWorkHours({ ...m, workHours: false }, new Date('2026-12-26T03:00:00Z')), true, 'switched off');
});

test('mail settings refuse working hours that end before they start', async () => {
  const cur = (await call('boss', 'GET', '/admin/marketing/mail-settings')).json;
  const r = await call('boss', 'PUT', '/admin/marketing/mail-settings', { ...cur, hasPassword: undefined, sentToday: undefined, workStart: 17, workEnd: 9 });
  assert.equal(r.status, 422);
  assert.ok(r.json.fields?.workEnd);
});

test('follow-ups: sent days later, threaded, stopped by a reply; clicks are counted', async () => {
  for (const [email, name] of [['ana@one.test', 'Ana Lee'], ['ben@two.test', 'Ben Ward']]) {
    assert.equal((await call('sales', 'POST', '/admin/marketing/contacts', { email, name, company: 'Co', tags: ['trial'] })).status, 201);
  }
  const bad = await call('sales', 'POST', '/admin/marketing/campaigns', { name: 'x', subject: 's', body: 'b', followups: [{ days: 0, body: 'x' }] });
  assert.equal(bad.status, 422, 'days must be 1 to 30');
  const c = await call('sales', 'POST', '/admin/marketing/campaigns', {
    name: 'Trial', subject: 'Websites for {{company}}', body: 'Hi {{first_name}},\n\nSee https://example.test/work?a=1&b=2 for examples.',
    audience: { tags: ['trial'] }, followups: [{ days: 3, subject: '', body: 'Hi {{first_name}}, just checking you saw this.' }],
  });
  assert.equal(c.status, 201);
  assert.equal(c.json.followups.length, 1);
  assert.equal((await call('sales', 'POST', `/admin/marketing/campaigns/${c.json.id}/start`)).json.queued, 2);

  const before = outbox.length;
  assert.equal(await tick({ force: true }), 'sent-one');
  assert.equal(await tick({ force: true }), 'sent-one');
  const first = outbox.slice(before);
  assert.equal(first.length, 2);
  assert.match(first[0].text, /Sam Sales\nSmart Stack Developers/, 'signature added');
  assert.match(first[0].html, /logo-mark-160\.png/, 'logo shown');
  assert.match(first[0].text, /https:\/\/example\.test\/work\?a=1&b=2/, 'plain text keeps the real link');
  // nothing more is due yet: the follow-ups wait three days
  assert.equal(await tick({ force: true }), 'idle');
  let cur = await call('sales', 'GET', `/admin/marketing/campaigns/${c.json.id}`);
  assert.equal(cur.json.status, 'sending');
  assert.equal(cur.json.queued, 2);

  // a click on the link in Ana's email
  const href = first[0].html.match(/href="([^"]+\/public\/c\/[^"]+)"/)[1].replace(/&amp;/g, '&');
  const click = await call('x', 'GET', apiPath(href));
  assert.equal(click.status, 302);
  assert.equal(click.location, 'https://example.test/work?a=1&b=2');
  // a changed destination is refused (no open redirect)
  const forged = apiPath(href).replace(encodeURIComponent('https://example.test/work?a=1&b=2'), encodeURIComponent('https://evil.test/'));
  assert.equal((await call('x', 'GET', forged)).status, 400);

  // Ben replies: his follow-up is stopped
  const ben = await db.one("SELECT id FROM contacts WHERE email = 'ben@two.test'");
  const rep = await call('sales', 'POST', `/admin/marketing/contacts/${ben.id}/replied`);
  assert.equal(rep.json.stopped, 1);

  // three days later
  await db.query("UPDATE campaign_sends SET send_after = now() - interval '1 minute' WHERE step = 1");
  const mid = outbox.length;
  assert.equal(await tick({ force: true }), 'sent-one');
  const fu = outbox.slice(mid);
  assert.equal(fu.length, 1);
  assert.equal(fu[0].to.address, 'ana@one.test');
  assert.equal(fu[0].subject, 'Re: Websites for Co');
  assert.ok(fu[0].headers['In-Reply-To'], 'threaded under the first email');
  assert.match(fu[0].text, /^Hi Ana, just checking/);

  cur = await call('sales', 'GET', `/admin/marketing/campaigns/${c.json.id}`);
  assert.equal(cur.json.status, 'done');
  assert.equal(cur.json.reached, 2);
  assert.equal(cur.json.clicked, 1);
  assert.equal(cur.json.replied, 1);
  const sends = await call('sales', 'GET', `/admin/marketing/campaigns/${c.json.id}/sends`);
  assert.equal(sends.json.rows.filter((r) => r.step === 1).length, 2);
  assert.ok(sends.json.rows.some((r) => r.step === 1 && r.status === 'skipped' && /Replied/.test(r.error)));
});

test('Interested: the contact becomes an enquiry', async () => {
  const ana = await db.one("SELECT id FROM contacts WHERE email = 'ana@one.test'");
  const r = await call('sales', 'POST', `/admin/marketing/contacts/${ana.id}/enquiry`, { note: 'Wants a quote for a booking site' });
  assert.equal(r.status, 201);
  const e = await db.one('SELECT name, email, message, page FROM enquiries WHERE id = $1', [r.json.enquiryId]);
  assert.equal(e.email, 'ana@one.test');
  assert.equal(e.page, 'Email campaign');
  assert.match(e.message, /Trial/);
  assert.match(e.message, /booking site/);
  const tags = (await db.one('SELECT tags FROM contacts WHERE id = $1', [ana.id])).tags;
  assert.ok(tags.includes('interested'));
});

test('website sign-up needs the confirm link before anything is sent', async () => {
  const before = outbox.length;
  const r = await fetch(`${base}/public/subscribe`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: 'New@Reader.test', name: 'Nia Reader' }) });
  assert.equal(r.status, 200);
  const c = await db.one("SELECT status, tags FROM contacts WHERE email = 'new@reader.test'");
  assert.equal(c.status, 'pending');
  const mail = outbox.slice(before);
  assert.equal(mail.length, 1);
  assert.equal(mail[0].to, 'new@reader.test');
  const link = mail[0].text.match(/https?:\/\/\S+\/subscribe\/confirm\/[a-f0-9]{32}/)[0];

  // a pending person is not in any audience yet, and the team cannot sign them up by hand
  const pend = await db.one("SELECT id FROM contacts WHERE email = 'new@reader.test'");
  assert.equal((await call('sales', 'PATCH', `/admin/marketing/contacts/${pend.id}`, { status: 'subscribed' })).status, 422);
  assert.equal((await call('sales', 'POST', '/admin/marketing/audience', { audience: { tags: ['newsletter'] } })).json.count, 0);

  // the honeypot quietly drops bots
  await fetch(`${base}/public/subscribe`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: 'bot@spam.test', website: 'x' }) });
  assert.equal(await db.one("SELECT id FROM contacts WHERE email = 'bot@spam.test'"), null);

  const page = await call('x', 'GET', apiPath(link));
  assert.equal(page.status, 200);
  assert.match(page.json, /Yes, subscribe me/);
  const ok = await fetch(base + apiPath(link), { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: '' });
  assert.equal(ok.status, 200);
  const after = await db.one("SELECT status, tags, consent_at, confirm_token FROM contacts WHERE email = 'new@reader.test'");
  assert.equal(after.status, 'subscribed');
  assert.ok(after.tags.includes('newsletter'));
  assert.ok(after.consent_at);
  assert.equal(after.confirm_token, null);
  assert.equal((await call('x', 'GET', apiPath(link))).status, 404, 'the link works once');
  assert.equal((await call('sales', 'POST', '/admin/marketing/audience', { audience: { tags: ['newsletter'] } })).json.count, 1);
});

test('publishing a guide prepares a newsletter draft (never sends it)', async () => {
  const p = await call('boss', 'POST', '/admin/posts', { title: 'How to plan a booking website', slug: 'plan-a-booking-website', excerpt: 'A short checklist.', body: 'Text', status: 'draft' });
  assert.equal(p.status, 201);
  assert.equal(await db.one("SELECT id FROM campaigns WHERE name LIKE 'Newsletter:%'"), null, 'a draft post does not');
  const pub = await call('boss', 'PUT', `/admin/posts/${p.json.id}`, { ...p.json, status: 'published' });
  assert.equal(pub.status, 200);
  const c = await db.one("SELECT status, audience, body FROM campaigns WHERE name = 'Newsletter: How to plan a booking website'");
  assert.equal(c.status, 'draft');
  assert.deepEqual(c.audience.tags, ['newsletter']);
  assert.match(c.body, /\/insights\/plan-a-booking-website/);
  // saving it again does not make another
  await call('boss', 'PUT', `/admin/posts/${p.json.id}`, { ...pub.json, title: 'How to plan a booking website' });
  assert.equal(Number((await db.one("SELECT count(*)::int AS n FROM campaigns WHERE name LIKE 'Newsletter:%'")).n), 1);
});

test('dashboard numbers', async () => {
  const s = await call('sales', 'GET', '/admin/marketing/stats');
  assert.equal(s.status, 200);
  assert.equal(s.json.sent7, 3);
  assert.equal(s.json.clicked7, 1);
  assert.equal(s.json.replied7, 1);
  assert.equal(s.json.signups30, 1);
  assert.equal(s.json.newsletter, 1);
  assert.equal(s.json.days.length, 14);
  assert.equal(s.json.days.at(-1).sent, 3);
});
