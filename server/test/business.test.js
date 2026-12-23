/* 2-step sign-in, pipeline, clients, quotes and invoices, the client portal, bookings,
   analytics, reviews and hiring (interviews, offers). Mail stays in memory. */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const tmp = mkdtempSync(join(tmpdir(), 'ss-biz-'));
process.env.DEV_DATA_DIR = 'memory://';
process.env.UPLOAD_DIR = tmp;
process.env.MAIL_TRANSPORT = 'json';

const { db } = await import('../src/db.js');
const { migrate } = await import('../src/migrate.js');
const { hashPassword } = await import('../src/auth.js');
const { createApp } = await import('../src/app.js');
const { codeAt, stepNow, checkCode, base32Decode, base32Encode } = await import('../src/totp.js');
const { totals } = await import('../src/routes/clients.js');
const { londonToUtc, freeSlots } = await import('../src/routes/booking.js');
const { auditHtml } = await import('../src/routes/insights.js');
const { outbox } = await import('../src/mailer.js');

const ORIGIN = 'http://localhost:5190';
const pw = `t${randomBytes(9).toString('hex')}9`; // made up for this run only
let server; let base;
const jar = {};
async function call(who, method, path, body, { headers = {}, form } = {}) {
  const h = { origin: ORIGIN, 'x-requested-with': 'ss-admin', ...headers };
  if (jar[who]) h.cookie = jar[who];
  let payload;
  if (form) { h['content-type'] = 'application/x-www-form-urlencoded'; payload = new URLSearchParams(form).toString(); }
  else if (body) { h['content-type'] = 'application/json'; payload = JSON.stringify(body); }
  const r = await fetch(base + path, { method, headers: h, body: payload, redirect: 'manual' });
  const set = r.headers.get('set-cookie');
  if (set) jar[who] = set.split(';')[0];
  const text = await r.text();
  let json; try { json = JSON.parse(text); } catch { json = text; }
  return { status: r.status, json, headers: r.headers };
}
const tokenOf = (url) => url.split('/').pop();

before(async () => {
  await migrate({ log: () => {} });
  const h = await hashPassword(pw);
  await db.query("INSERT INTO users (email, name, role, password_hash) VALUES ('boss@example.test', 'Boss', 'super_admin', $1), ('sales@example.test', 'Sam Sales', 'sales', $1), ('ed@example.test', 'Eddie', 'editor', $1)", [h]);
  server = createApp().listen(0);
  base = `http://127.0.0.1:${server.address().port}/api/v1`;
  for (const [who, email] of [['boss', 'boss@example.test'], ['sales', 'sales@example.test'], ['ed', 'ed@example.test']]) {
    assert.equal((await call(who, 'POST', '/admin/auth/login', { email, password: pw })).status, 200);
  }
  await call('boss', 'PUT', '/admin/marketing/mail-settings', { host: 'smtp.example.test', port: 465, user: 'u', fromEmail: 'info@example.test', fromName: 'Smart Stack', dailyLimit: 100, gapSeconds: 5, footer: 'Smart Stack Developers Ltd', password: `x${randomBytes(6).toString('hex')}` });
});
after(async () => { server.close(); await db.close(); rmSync(tmp, { recursive: true, force: true }); });

test('one-time codes match the RFC 6238 test vector and refuse reuse', () => {
  // RFC 6238 SHA-1 secret "12345678901234567890", time 59 s → 94287082 (last 6 digits 287082)
  const secret = base32Encode(Buffer.from('12345678901234567890'));
  assert.equal(base32Decode(secret).toString(), '12345678901234567890');
  assert.equal(codeAt(secret, 1), '287082');
  const now = Date.now();
  const step = checkCode(secret, codeAt(secret, stepNow(now)), null, now);
  assert.equal(step, stepNow(now));
  assert.equal(checkCode(secret, codeAt(secret, stepNow(now)), step, now), null, 'the same code twice');
  assert.equal(checkCode(secret, '000000x', null, now), null);
});

test('2-step sign-in: setup, sign-in with code, recovery code, reset by super admin', async () => {
  const setup = await call('sales', 'POST', '/admin/auth/2fa/setup');
  assert.equal(setup.status, 200);
  assert.match(setup.json.uri, /^otpauth:\/\/totp\//);
  assert.equal((await call('sales', 'POST', '/admin/auth/2fa/enable', { code: '000000' })).status, 422);
  const on = await call('sales', 'POST', '/admin/auth/2fa/enable', { code: codeAt(setup.json.secret, stepNow()) });
  assert.equal(on.status, 200);
  assert.equal(on.json.user.twoFactor, true);
  assert.equal(on.json.recoveryCodes.length, 10);
  const stored = await db.one("SELECT totp_secret FROM users WHERE email = 'sales@example.test'");
  assert.ok(!stored.totp_secret.includes(setup.json.secret), 'secret is stored encrypted');

  // the password alone no longer signs in
  delete jar.s2;
  const step1 = await call('s2', 'POST', '/admin/auth/login', { email: 'sales@example.test', password: pw });
  assert.equal(step1.status, 200);
  assert.equal(step1.json.twoFactor, true);
  assert.equal(jar.s2, undefined, 'no session cookie yet');
  assert.equal((await call('s2', 'POST', '/admin/auth/2fa', { ticket: step1.json.ticket, code: '123456' })).status, 401);
  assert.equal((await call('s2', 'POST', '/admin/auth/2fa', { ticket: 'forged', code: '123456' })).status, 401);
  // a recovery code works once
  const rc = on.json.recoveryCodes[0];
  const viaRc = await call('s2', 'POST', '/admin/auth/2fa', { ticket: step1.json.ticket, code: rc.toUpperCase() });
  assert.equal(viaRc.status, 200);
  assert.equal(viaRc.json.user.recoveryLeft, 9);
  delete jar.s3;
  const again = await call('s3', 'POST', '/admin/auth/login', { email: 'sales@example.test', password: pw });
  assert.equal((await call('s3', 'POST', '/admin/auth/2fa', { ticket: again.json.ticket, code: rc })).status, 401, 'used recovery code');

  // the boss resets it (lost phone), which also signs the user out everywhere
  const u = await db.one("SELECT id FROM users WHERE email = 'sales@example.test'");
  assert.equal((await call('sales', 'POST', `/admin/users/${u.id}/2fa-reset`)).status, 403);
  assert.equal((await call('boss', 'POST', `/admin/users/${u.id}/2fa-reset`)).status, 200);
  assert.equal((await call('s2', 'GET', '/admin/auth/me')).status, 401);
  delete jar.sales;
  const plain = await call('sales', 'POST', '/admin/auth/login', { email: 'sales@example.test', password: pw });
  assert.equal(plain.status, 200);
  assert.equal(plain.json.user.twoFactor, false);
  await db.query("UPDATE users SET failed_attempts = 0, locked_until = NULL");
});

test('money: pence sums and VAT', () => {
  const t = totals([{ text: 'a', qty: 3, price: 0.1 }, { text: 'b', qty: 1.5, price: 1000 }], 20);
  assert.equal(t.net, 30 + 150000);
  assert.equal(t.vat, 30006);
  assert.equal(t.total, 180036);
});

let clientId; let quote; let enquiryId;
test('pipeline: value, follow-up, board and make client', async () => {
  const e = await db.one("INSERT INTO enquiries (name, email, message) VALUES ('Priya Shah', 'priya@acme.example', 'We need an app') RETURNING id");
  enquiryId = e.id;
  const today = new Date().toISOString().slice(0, 10);
  const p = await call('sales', 'PATCH', `/admin/enquiries/${e.id}`, { value_gbp: 12000, follow_up_on: today, status: 'qualified' });
  assert.equal(p.status, 200);
  assert.equal(p.json.value_gbp, 12000);
  const board = await call('sales', 'GET', '/admin/enquiries/pipeline');
  assert.equal(board.json.totals.openValue, 12000);
  assert.equal(board.json.totals.due, 1);
  assert.equal((await call('sales', 'GET', '/admin/enquiries?due=1')).json.rows.length, 1);
  const made = await call('sales', 'POST', `/admin/enquiries/${e.id}/client`);
  assert.equal(made.status, 201);
  clientId = made.json.clientId;
  assert.equal((await call('sales', 'POST', `/admin/enquiries/${e.id}/client`)).json.existing, true);
  assert.equal((await call('ed', 'GET', '/admin/clients')).status, 403);
});

test('quotes: numbering, totals, public accept wins the deal; invoices need billing access', async () => {
  const bad = await call('sales', 'POST', '/admin/quotes', { client_id: clientId, title: 'App', items: [] });
  assert.equal(bad.status, 422);
  const q = await call('sales', 'POST', '/admin/quotes', { client_id: clientId, enquiry_id: enquiryId, title: 'Booking app', vat_rate: 20, items: [{ text: 'Design', qty: 2, price: 500 }, { text: 'Build', qty: 1, price: 4000.5 }] });
  assert.equal(q.status, 201);
  assert.match(q.json.number, /^Q-\d{4}-001$/);
  assert.equal(q.json.total, Math.round(500050 * 1.2));
  quote = q.json;
  const q2 = await call('sales', 'POST', '/admin/quotes', { client_id: clientId, title: 'Extra', items: [{ text: 'x', qty: 1, price: 1 }] });
  assert.match(q2.json.number, /-002$/);

  const t = tokenOf(quote.url);
  const draftPage = await call('anon', 'GET', `/public/q/${t}`);
  assert.equal(draftPage.status, 200);
  assert.match(draftPage.json, /Draft: this quotation has not been sent/);
  assert.equal(draftPage.headers.get('x-robots-tag'), 'noindex, nofollow');
  assert.match(draftPage.headers.get('content-security-policy'), /default-src 'none'/);
  // answering a draft does nothing
  await call('anon', 'POST', `/public/q/${t}`, null, { form: { name: 'Priya Shah', agree: '1', answer: 'accept' } });
  assert.equal((await db.one('SELECT status FROM quotes WHERE id = $1', [quote.id])).status, 'draft');

  const sent = await call('sales', 'POST', `/admin/quotes/${quote.id}/send`, { email: true });
  assert.equal(sent.status, 200);
  assert.ok(outbox.some((m) => m.subject.startsWith(`Quotation ${quote.number}`) && m.text.includes(`/q/${t}`)));
  assert.equal((await db.one('SELECT status FROM enquiries WHERE id = $1', [enquiryId])).status, 'proposal');
  const page = await call('anon', 'GET', `/public/q/${t}`);
  assert.match(page.json, /Accept quotation/);
  assert.match(page.json, /£6,000\.60/); // 4000.50 + 1000 + 20% VAT
  const noTick = await call('anon', 'POST', `/public/q/${t}`, null, { form: { name: 'Priya Shah', answer: 'accept' } });
  assert.equal(noTick.status, 422);
  const ok = await call('anon', 'POST', `/public/q/${t}`, null, { form: { name: '<b>Priya</b> Shah', agree: '1', answer: 'accept' } });
  assert.equal(ok.status, 200);
  assert.match(ok.json, /Accepted by &lt;b&gt;Priya&lt;\/b&gt; Shah/, 'names are escaped');
  assert.equal((await db.one('SELECT status FROM enquiries WHERE id = $1', [enquiryId])).status, 'won');
  assert.equal((await call('sales', 'PUT', `/admin/quotes/${quote.id}`, { client_id: clientId, title: 'x', items: [{ text: 'x', qty: 1, price: 1 }] })).status, 422);
  assert.equal((await call('anon', 'GET', '/public/q/notatoken')).status, 404);

  // invoices: sales cannot, the boss can
  assert.equal((await call('sales', 'POST', `/admin/invoices/from-quote/${quote.id}`)).status, 403);
  const inv = await call('boss', 'POST', `/admin/invoices/from-quote/${quote.id}`);
  assert.equal(inv.status, 201);
  assert.match(inv.json.number, /^INV-\d{4}-001$/);
  assert.equal(inv.json.total, quote.total);
  await call('boss', 'PUT', '/admin/settings/billing', { vatRegistered: true, vatNumber: 'GB000000000', vatRate: 20, paymentDays: 14, quoteDays: 30, bank: 'Account: Test only', terms: 'Pay in 14 days' });
  await call('boss', 'POST', `/admin/invoices/${inv.json.id}/send`, { email: false });
  const ip = await call('anon', 'GET', `/public/invoice/${tokenOf(inv.json.url)}`);
  assert.match(ip.json, /Reference: INV-/);
  assert.match(ip.json, /VAT GB000000000/);
  const paid = await call('boss', 'POST', `/admin/invoices/${inv.json.id}/paid`);
  assert.equal(paid.json.status, 'paid');
  assert.equal((await call('boss', 'POST', `/admin/invoices/${inv.json.id}/void`)).status, 422);
  assert.equal((await call('boss', 'GET', '/admin/invoices')).json.summary.paidMonth, quote.total);
});

test('client portal: off by default, projects, updates, files only for that client', async () => {
  const c = await call('sales', 'GET', `/admin/clients/${clientId}`);
  assert.equal(c.json.portalUrl, null);
  const p = await call('sales', 'POST', `/admin/clients/${clientId}/projects`, { title: 'Booking app', status: 'in_progress', progress: 40 });
  assert.equal(p.status, 201);
  await call('sales', 'POST', `/admin/clients/projects/${p.json.id}/updates`, { text: 'Screens finished' });
  const fd = new FormData();
  fd.append('project_id', String(p.json.id));
  fd.append('file', new Blob(['hello'], { type: 'application/pdf' }), 'spec.pdf');
  const up = await fetch(`${base}/admin/clients/${clientId}/files`, { method: 'POST', headers: { origin: ORIGIN, 'x-requested-with': 'ss-admin', cookie: jar.sales }, body: fd });
  assert.equal(up.status, 201);
  const file = await up.json();
  const fdBad = new FormData();
  fdBad.append('file', new Blob(['x']), 'run.exe');
  assert.equal((await fetch(`${base}/admin/clients/${clientId}/files`, { method: 'POST', headers: { origin: ORIGIN, 'x-requested-with': 'ss-admin', cookie: jar.sales }, body: fdBad })).status, 422);

  const open = await call('sales', 'POST', `/admin/clients/${clientId}/portal`, { on: true });
  const t = tokenOf(open.json.portalUrl);
  const page = await call('anon', 'GET', `/public/portal/${t}`);
  assert.match(page.json, /Screens finished/);
  assert.match(page.json, /40% complete/);
  assert.match(page.json, new RegExp(quote.number));
  const dl = await fetch(`${base}/public/portal/${t}/files/${file.id}`);
  assert.equal(dl.status, 200);
  assert.equal(await dl.text(), 'hello');
  // another client's link cannot reach this file
  const other = await call('sales', 'POST', '/admin/clients', { name: 'Other Co' });
  const o = await call('sales', 'POST', `/admin/clients/${other.json.id}/portal`, { on: true });
  assert.equal((await fetch(`${base}/public/portal/${tokenOf(o.json.portalUrl)}/files/${file.id}`)).status, 404);
  // a new link retires the old one; closing hides the page
  const fresh = await call('sales', 'POST', `/admin/clients/${clientId}/portal`, { on: true, newLink: true });
  assert.equal((await call('anon', 'GET', `/public/portal/${t}`)).status, 404);
  await call('sales', 'POST', `/admin/clients/${clientId}/portal`, { on: false });
  assert.equal((await call('anon', 'GET', `/public/portal/${tokenOf(fresh.json.portalUrl)}`)).status, 404);
  assert.equal((await call('boss', 'DELETE', `/admin/clients/${clientId}`)).status, 422, 'kept while it has quotes');
});

test('bookings: UK time slots, one per slot, enquiry, invite and cancel', async () => {
  assert.equal(londonToUtc('2026-01-15', 10).toISOString(), '2026-01-15T10:00:00.000Z');
  assert.equal(londonToUtc('2026-07-15', 10).toISOString(), '2026-07-15T09:00:00.000Z');
  const days = await freeSlots({ open: true, weekdays: ['1', '2', '3', '4', '5', '6', '7'], start: 10, end: 12, minutes: 30, noticeHours: 0, aheadDays: 3 }, Date.parse('2026-03-27T08:00:00Z'));
  assert.equal(days[0].date, '2026-03-27');
  assert.deepEqual(days[0].slots.map((s) => s.time), ['10:00', '10:30', '11:00', '11:30']);
  // the clocks go forward on 29 March 2026: 10:00 UK is 09:00 UTC from then
  assert.equal(days.find((d) => d.date === '2026-03-30').slots[0].start, '2026-03-30T09:00:00.000Z');

  await call('boss', 'PUT', '/admin/settings/booking', { open: true, weekdays: ['1', '2', '3', '4', '5', '6', '7'], start: 0, end: 24, minutes: 30, noticeHours: 0, aheadDays: 3, meetingLink: 'https://meet.example.test/abc', notifyEmail: '' });
  assert.equal((await call('boss', 'PUT', '/admin/settings/booking', { open: true, weekdays: ['9'], start: 10, end: 9, minutes: 30 })).status, 422);
  const s = await call('anon', 'GET', '/public/booking/slots');
  const slot = s.json.days[0].slots[1];
  const bad = await call('anon', 'POST', '/public/bookings', { name: 'Al', email: 'al@co.example', start: '2020-01-01T10:00:00Z' });
  assert.equal(bad.status, 409);
  const b = await call('anon', 'POST', '/public/bookings', { name: 'Alex Kim', email: 'alex@co.example', company: 'Co', topic: 'A CRM', start: slot.start });
  assert.equal(b.status, 201);
  assert.equal(b.json.emailed, true);
  assert.equal((await call('anon', 'POST', '/public/bookings', { name: 'Bo Li', email: 'bo@co.example', start: slot.start })).status, 409, 'slot taken');
  const after = await call('anon', 'GET', '/public/booking/slots');
  assert.ok(!after.json.days.some((d) => d.slots.some((x) => x.start === slot.start)));
  const mail = outbox.find((m) => m.to === 'alex@co.example');
  assert.match(mail.icalEvent.content, /BEGIN:VEVENT/);
  assert.match(mail.icalEvent.content, /meet\.example\.test/);
  const enq = await db.one("SELECT service, status FROM enquiries WHERE email = 'alex@co.example'");
  assert.equal(enq.service, 'Strategy call');
  const t = tokenOf(b.json.manage);
  assert.match((await call('anon', 'GET', `/public/b/${t}`)).json, /Cancel this call/);
  assert.match((await call('anon', 'POST', `/public/b/${t}`, null, { form: { cancel: '1' } })).json, /Call cancelled/);
  assert.equal((await call('boss', 'GET', '/admin/bookings')).json.rows[0].status, 'cancelled');
  assert.equal((await call('anon', 'POST', '/public/bookings', { name: 'Bo Li', email: 'bo@co.example', start: slot.start })).status, 201, 'free again');
});

test('analytics: counts views without cookies, ignores bots, admin pages and Do Not Track', async () => {
  const ua = { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0) Chrome/120' };
  for (const path of ['/', '/about', '/about/']) await call('anon', 'POST', '/public/hit', { path, ref: 'https://www.google.com/search' }, { headers: ua });
  await call('anon', 'POST', '/public/hit', { path: '/admin/users' }, { headers: ua });
  await call('anon', 'POST', '/public/hit', { path: '/' }, { headers: { 'user-agent': 'Googlebot/2.1' } });
  await call('anon', 'POST', '/public/hit', { path: '/' }, { headers: { ...ua, dnt: '1' } });
  const r = await call('anon', 'POST', '/public/hit', { path: '/x' }, { headers: ua });
  assert.equal(r.status, 204);
  assert.equal(r.headers.get('set-cookie'), null);
  await new Promise((ok) => setTimeout(ok, 100));
  const a = await call('ed', 'GET', '/admin/analytics?days=7');
  assert.equal(a.status, 200);
  assert.equal(a.json.totals.views, 4);
  assert.equal(a.json.totals.visitors, 1);
  assert.deepEqual(a.json.pages.find((p) => p.path === '/about'), { path: '/about', n: 2 });
  assert.equal(a.json.refs[0].host, 'google.com');
  assert.ok(!a.json.pages.some((p) => p.path.startsWith('/admin')));
  assert.equal((await call('anon', 'GET', '/admin/analytics')).status, 401);
});

test('SEO page check finds the usual problems', () => {
  const r = auditHtml('<html><head><title>Hi</title></head><body><h1>A</h1><h1>B</h1><img src="x.png"><a href="/about">x</a></body></html>', 'https://site.example/');
  const text = r.issues.map((i) => i[1]).join(' | ');
  assert.match(text, /Title is short/);
  assert.match(text, /No meta description/);
  assert.match(text, /2 H1 headings/);
  assert.match(text, /1 image without alt/);
  assert.deepEqual(r.links, ['/about']);
});

test('reviews: invite link, consent needed to approve, public list shows approved only', async () => {
  const inv = await call('ed', 'POST', '/admin/reviews', { invited_name: 'Priya Shah', email: 'priya@acme.example' });
  assert.equal(inv.status, 201);
  assert.equal(inv.json.emailed, true);
  const t = tokenOf(inv.json.url);
  assert.equal((await call('ed', 'PATCH', `/admin/reviews/${inv.json.id}`, { status: 'approved' })).status, 422, 'not sent yet');
  assert.equal((await call('anon', 'POST', `/public/review/${t}`, null, { form: { name: 'Priya', rating: '5', text: 'short' } })).status, 422);
  await call('anon', 'POST', `/public/review/${t}`, null, { form: { name: 'Priya Shah', role: 'COO', company: 'Acme', rating: '5', text: 'Clear plan, honest pricing and a launch on time.' } });
  assert.equal((await call('ed', 'PATCH', `/admin/reviews/${inv.json.id}`, { status: 'approved' })).status, 422, 'no consent');
  assert.deepEqual((await call('anon', 'GET', '/public/reviews')).json, []);
  const inv2 = await call('ed', 'POST', '/admin/reviews', { invited_name: 'Tom' });
  await call('anon', 'POST', `/public/review/${tokenOf(inv2.json.url)}`, null, { form: { name: 'Tom Reed', rating: '4', text: 'Good team, quick to answer questions.', consent: '1' } });
  assert.equal((await call('ed', 'PATCH', `/admin/reviews/${inv2.json.id}`, { status: 'approved' })).status, 200);
  const pub = await call('anon', 'GET', '/public/reviews');
  assert.equal(pub.json.length, 1);
  assert.equal(pub.json[0].name, 'Tom Reed');
  assert.equal(pub.json[0].email, undefined);
  // the link works once
  assert.match((await call('anon', 'GET', `/public/review/${tokenOf(inv2.json.url)}`)).json, /We have your review/);
});

test('hiring: interview moves the stage, candidate email is noted, offer accept marks hired', async () => {
  const a = await db.one("INSERT INTO applications (job_title, name, email) VALUES ('Senior React Developer', 'Jo Bloggs', 'jo@mail.example') RETURNING id");
  assert.equal((await call('sales', 'GET', `/admin/hiring/applications/${a.id}/hiring`)).status, 403);
  const iv = await call('boss', 'POST', `/admin/hiring/applications/${a.id}/interviews`, { starts_at: new Date(Date.now() + 86400000).toISOString(), kind: 'video', location: 'https://meet.example.test/x' });
  assert.equal(iv.status, 201);
  assert.equal((await db.one('SELECT stage FROM applications WHERE id = $1', [a.id])).stage, 'interview');
  assert.equal((await call('boss', 'GET', '/admin/hiring/interviews')).json.length, 1);
  const em = await call('boss', 'POST', `/admin/hiring/applications/${a.id}/email`, { subject: 'Interview invitation', text: 'Hello Jo, see you tomorrow.' });
  assert.equal(em.status, 200);
  assert.match(em.json.notes.at(-1).text, /Interview invitation/);
  const o = await call('boss', 'POST', `/admin/hiring/applications/${a.id}/offers`, { role: 'Senior React Developer', salary: '£60,000 a year', start_date: '2027-02-01' });
  assert.equal(o.status, 201);
  const t = tokenOf(o.json.url);
  await call('boss', 'POST', `/admin/hiring/offers/${o.json.id}/send`, { email: true });
  assert.equal((await db.one('SELECT stage FROM applications WHERE id = $1', [a.id])).stage, 'offer');
  const page = await call('anon', 'GET', `/public/offer/${t}`);
  assert.match(page.json, /£60,000 a year/);
  assert.match(page.json, /Accept the offer/);
  await call('anon', 'POST', `/public/offer/${t}`, null, { form: { name: 'Jo Bloggs', answer: 'accept' } });
  assert.equal((await db.one('SELECT stage FROM applications WHERE id = $1', [a.id])).stage, 'hired');
  assert.equal((await call('boss', 'PUT', `/admin/hiring/offers/${o.json.id}`, { role: 'x' })).status, 422, 'answered offers are fixed');
});
