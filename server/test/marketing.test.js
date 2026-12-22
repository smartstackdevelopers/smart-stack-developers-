/* Email marketing: settings, contacts import, campaign sending with limits, unsubscribe.
   Mail is not really sent here (MAIL_TRANSPORT=json keeps it in memory). */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const tmp = mkdtempSync(join(tmpdir(), 'ss-mk-'));
process.env.DEV_DATA_DIR = 'memory://';
process.env.UPLOAD_DIR = tmp;
process.env.MAIL_TRANSPORT = 'json';

const { db } = await import('../src/db.js');
const { migrate } = await import('../src/migrate.js');
const { hashPassword } = await import('../src/auth.js');
const { createApp } = await import('../src/app.js');
const { tick } = await import('../src/campaigns.js');
const { outbox } = await import('../src/mailer.js');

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
  const r = await fetch(base + path, { method, headers: h, body: payload });
  const set = r.headers.get('set-cookie');
  if (set) jar[who] = set.split(';')[0];
  const text = await r.text();
  let json; try { json = JSON.parse(text); } catch { json = text; }
  return { status: r.status, json };
}

before(async () => {
  await migrate({ log: () => {} });
  const h = await hashPassword(pw);
  await db.query("INSERT INTO users (email, name, role, password_hash) VALUES ('boss@example.test', 'Boss', 'super_admin', $1), ('sales@example.test', 'Sam Sales', 'sales', $1), ('hr@example.test', 'Hana HR', 'hr', $1)", [h]);
  server = createApp().listen(0);
  base = `http://127.0.0.1:${server.address().port}/api/v1`;
  for (const [who, email] of [['boss', 'boss@example.test'], ['sales', 'sales@example.test'], ['hr', 'hr@example.test']]) {
    assert.equal((await call(who, 'POST', '/admin/auth/login', { email, password: pw })).status, 200);
  }
});
after(async () => { server.close(); await db.close(); rmSync(tmp, { recursive: true, force: true }); });

test('mail settings keep the password secret', async () => {
  assert.equal((await call('sales', 'GET', '/admin/marketing/mail-settings')).status, 403);
  assert.equal((await call('boss', 'POST', '/admin/marketing/mail-settings/test')).status, 422);
  // a normal-looking password is refused for Gmail before it is stored
  const normal = await call('boss', 'PUT', '/admin/marketing/mail-settings', {
    host: 'smtp.gmail.com', port: 465, user: 'sender@example.test', dailyLimit: 2, gapSeconds: 5, footer: 'x', password: `Ab${randomBytes(6).toString('hex')}!9`,
  });
  assert.equal(normal.status, 422);
  assert.ok(normal.json.fields?.password);
  assert.ok(!(await db.one("SELECT 1 AS x FROM settings WHERE key = 'mail_secret'")), 'nothing stored');
  const saved = await call('boss', 'PUT', '/admin/marketing/mail-settings', {
    host: 'smtp.gmail.com', port: 465, user: 'Sender@Example.test', fromName: 'Smart Stack', dailyLimit: 2, gapSeconds: 5,
    footer: 'Smart Stack Developers Ltd, London', password: 'abcd efgh ijkl mnop',
  });
  assert.equal(saved.status, 200);
  assert.equal(saved.json.hasPassword, true);
  assert.equal(saved.json.password, undefined);
  assert.equal(saved.json.user, 'sender@example.test');
  const raw = await db.one("SELECT value FROM settings WHERE key = 'mail_secret'");
  assert.ok(!JSON.stringify(raw.value).includes('abcdefghijklmnop'), 'stored encrypted');
  // saving again without a password keeps the old one
  const again = await call('boss', 'PUT', '/admin/marketing/mail-settings', { ...saved.json, hasPassword: undefined, sentToday: undefined });
  assert.equal(again.json.hasPassword, true);
  const t = await call('boss', 'POST', '/admin/marketing/mail-settings/test');
  assert.equal(t.status, 200);
  assert.equal(outbox.at(-1).to, 'boss@example.test');
});

test('mail settings: Resend-style sign-in and passwords kept as typed', async () => {
  const base = { host: 'smtp.resend.com', port: 465, dailyLimit: 2, gapSeconds: 5, footer: 'Smart Stack Developers Ltd, London' };
  const noFrom = await call('boss', 'PUT', '/admin/marketing/mail-settings', { ...base, user: 'resend' });
  assert.equal(noFrom.status, 422);
  assert.ok(noFrom.json.fields?.fromEmail);
  const spaced = `re ${randomBytes(4).toString('hex')} x`; // made up; spaces must survive for non-Gmail servers
  const ok = await call('boss', 'PUT', '/admin/marketing/mail-settings', { ...base, user: 'resend', fromEmail: 'info@example.test', password: spaced });
  assert.equal(ok.status, 200);
  assert.equal(ok.json.user, 'resend');
  // an email typed as the sign-in for Resend becomes the From address
  const fixed = await call('boss', 'PUT', '/admin/marketing/mail-settings', { ...base, user: 'Info@Example.test' });
  assert.equal(fixed.status, 200);
  assert.equal(fixed.json.user, 'resend');
  assert.equal(fixed.json.fromEmail, 'info@example.test');
  const { getMailSettings } = await import('../src/mailer.js');
  assert.equal((await getMailSettings()).password, spaced);
  // back to the Gmail-style settings the campaign test below uses
  const back = await call('boss', 'PUT', '/admin/marketing/mail-settings', { host: 'smtp.gmail.com', port: 465, user: 'sender@example.test', fromName: 'Smart Stack', dailyLimit: 2, gapSeconds: 5, footer: 'Smart Stack Developers Ltd, London', password: 'abcd efgh ijkl mnop' });
  assert.equal(back.status, 200);
});

test('contacts: import, rules, roles', async () => {
  assert.equal((await call('hr', 'GET', '/admin/marketing/contacts')).status, 403);
  const imp = await call('sales', 'POST', '/admin/marketing/contacts/import', {
    tags: ['UK'], source: 'Expo 2026',
    rows: [
      { email: 'Ayesha@Alpha.test', name: 'Ayesha Malik', company: 'Alpha Ltd', tags: 'agency' },
      { email: 'bilal@beta.test', name: 'Bilal Ahmed', company: 'Beta Co', tags: 'agency; retail' },
      { email: 'carl@gamma.test', name: '', company: 'Gamma' },
      { email: 'not-an-email', name: 'Nope' },
      { email: 'ayesha@alpha.test', name: 'Other Name' },
    ],
  });
  assert.equal(imp.status, 200);
  assert.deepEqual([imp.json.added, imp.json.updated, imp.json.invalid], [3, 1, 1]);
  const list = await call('sales', 'GET', '/admin/marketing/contacts?tag=agency');
  assert.equal(list.json.total, 2);
  const ayesha = list.json.rows.find((r) => r.email === 'ayesha@alpha.test');
  assert.equal(ayesha.name, 'Ayesha Malik', 'existing name is kept');
  assert.deepEqual(ayesha.tags.sort(), ['agency', 'uk']);
  assert.equal((await call('sales', 'POST', '/admin/marketing/contacts', { email: 'bilal@beta.test' })).status, 422);
  const carl = (await call('sales', 'GET', '/admin/marketing/contacts?q=carl')).json.rows[0];
  assert.equal((await call('sales', 'PATCH', `/admin/marketing/contacts/${carl.id}`, { status: 'unsubscribed' })).status, 200);
  const back = await call('sales', 'PATCH', `/admin/marketing/contacts/${carl.id}`, { status: 'subscribed' });
  assert.equal(back.status, 422);
});

test('campaign: preview, start, slow sending, daily limit, unsubscribe', async () => {
  const tpl = await call('sales', 'POST', '/admin/marketing/templates', { name: 'Intro', subject: 'Hi {{first_name|there}}', body: 'Hello {{first_name|there}},\n\nWe help {{company|your team}} ship faster.' });
  assert.equal(tpl.status, 201);
  const c = await call('sales', 'POST', '/admin/marketing/campaigns', { name: 'December intro', subject: 'Ideas for {{company}}', body: 'Hi {{first_name|there}},\n\nWe build websites. https://smartstack-developers.vercel.app', audience: { tags: ['UK'] } });
  assert.equal(c.status, 201);
  assert.equal(c.json.audienceSize, 2, 'unsubscribed Carl is left out');
  const pv = await call('sales', 'POST', '/admin/marketing/campaigns/preview', { subject: 'Ideas for {{company}}', body: 'Hi {{first_name|there}}', audience: { tags: ['uk'] } });
  assert.equal(pv.json.subject, 'Ideas for Alpha Ltd');
  assert.match(pv.json.text, /^Hi Ayesha/);
  assert.match(pv.json.text, /Unsubscribe: https:\/\/.+\/api\/v1\/public\/unsubscribe\//);

  const started = await call('sales', 'POST', `/admin/marketing/campaigns/${c.json.id}/start`);
  assert.equal(started.status, 200);
  assert.equal(started.json.status, 'sending');
  assert.equal(started.json.queued, 2);
  assert.equal((await call('sales', 'PUT', `/admin/marketing/campaigns/${c.json.id}`, { name: 'x' })).status, 422, 'no edits while sending');

  const before = outbox.length;
  assert.equal(await tick({ force: true }), 'sent-one');
  assert.equal(await tick(), 'waiting', 'waits the gap between emails');
  // the test email earlier counts toward nothing; the daily limit is 2 campaign emails
  assert.equal(await tick({ force: true }), 'sent-one');
  const sent = outbox.slice(before);
  assert.equal(sent.length, 2);
  assert.equal(sent[0].subject, 'Ideas for Alpha Ltd');
  assert.match(sent[0].headers['List-Unsubscribe'], /unsubscribe\/[a-f0-9]{32}>$/);
  assert.equal(sent[0].from.address, 'sender@example.test');
  const done = await call('sales', 'GET', `/admin/marketing/campaigns/${c.json.id}`);
  assert.equal(done.json.status, 'done');
  assert.equal(done.json.sent, 2);

  // a second campaign is held by the daily limit
  const c2 = await call('sales', 'POST', '/admin/marketing/campaigns', { name: 'Follow-up', subject: 'Again', body: 'Hi again', audience: { tags: [] } });
  await call('sales', 'POST', `/admin/marketing/campaigns/${c2.json.id}/start`);
  assert.equal(await tick({ force: true }), 'daily-limit');

  // unsubscribe through the link in the email
  const tokenUrl = sent[1].headers['List-Unsubscribe'].slice(1, -1);
  const path = tokenUrl.slice(tokenUrl.indexOf('/public/'));
  const page = await call('x', 'GET', path);
  assert.equal(page.status, 200);
  assert.match(page.json, /<form method="post"/);
  // as a mail app sends it: no admin header, no Origin
  const one = await fetch(base + path, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: 'List-Unsubscribe=One-Click' });
  assert.equal(one.status, 200);
  assert.match(await one.text(), /You are unsubscribed/);
  const who = await db.one("SELECT status FROM contacts WHERE email = 'bilal@beta.test'");
  assert.equal(who.status, 'unsubscribed');
  assert.equal((await call('x', 'GET', '/public/unsubscribe/deadbeef')).status, 404);

  // stopping the held campaign skips what is left
  const stop = await call('sales', 'POST', `/admin/marketing/campaigns/${c2.json.id}/cancel`);
  assert.equal(stop.json.status, 'cancelled');
  assert.equal(stop.json.queued, 0);
});
