/* End-to-end check of the admin API against a throw-away in-memory database.
   Run: npm test   (inside server/) */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const tmp = mkdtempSync(join(tmpdir(), 'ss-api-'));
process.env.DEV_DATA_DIR = 'memory://';
process.env.UPLOAD_DIR = tmp;

const { db } = await import('../src/db.js');
const { migrate } = await import('../src/migrate.js');
const { seed } = await import('../src/seed.js');
const { hashPassword } = await import('../src/auth.js');
const { createApp } = await import('../src/app.js');
const { toBlocks } = await import('../../src/lib/mdlite.js');

const ORIGIN = 'http://localhost:5190';
const pw = `t${randomBytes(9).toString('hex')}9`; // made up for this run only
let server; let base; let cookie = '';

async function call(method, path, body, { headers = {}, raw = false, auth = true } = {}) {
  const h = { origin: ORIGIN, 'x-requested-with': 'ss-admin', ...headers };
  if (auth && cookie) h.cookie = cookie;
  let payload = body;
  if (body && !(body instanceof FormData)) { h['content-type'] = 'application/json'; payload = JSON.stringify(body); }
  const r = await fetch(base + path, { method, headers: h, body: payload });
  const set = r.headers.get('set-cookie');
  if (set && auth) cookie = set.split(';')[0];
  if (raw) return r;
  const text = await r.text();
  let json; try { json = JSON.parse(text); } catch { json = text; }
  return { status: r.status, json };
}

before(async () => {
  await migrate({ log: () => {} });
  await seed({ log: () => {} });
  await db.query("INSERT INTO users (email, name, role, password_hash) VALUES ('owner@example.test', 'Test Owner', 'super_admin', $1)", [await hashPassword(pw)]);
  server = createApp().listen(0);
  base = `http://127.0.0.1:${server.address().port}/api/v1`;
});
after(async () => { server.close(); await db.close(); rmSync(tmp, { recursive: true, force: true }); });

test('sign-in rules', async () => {
  assert.equal((await call('GET', '/admin/dashboard')).status, 401);
  assert.equal((await call('POST', '/admin/auth/login', { email: 'owner@example.test', password: 'wrong-pass-1' })).status, 401);
  assert.equal((await call('POST', '/admin/auth/login', { email: 'owner@example.test', password: pw }, { headers: { 'x-requested-with': '' } })).status, 403);
  assert.equal((await call('POST', '/admin/auth/login', { email: 'owner@example.test', password: pw }, { headers: { origin: 'https://evil.example' } })).status, 403);
  const ok = await call('POST', '/admin/auth/login', { email: 'OWNER@example.test', password: pw });
  assert.equal(ok.status, 200);
  assert.equal(ok.json.user.role, 'super_admin');
  assert.match(cookie, /^ss_admin=/);
  assert.equal((await call('GET', '/admin/auth/me')).json.user.email, 'owner@example.test');
});

test('starter content and blog editing', async () => {
  const list = await call('GET', '/admin/posts');
  assert.equal(list.json.total, 6);
  const pub = await call('GET', '/public/posts', null, { auth: false });
  assert.equal(pub.json.length, 6);
  assert.equal(pub.json[0].slug, 'ai-automation-uk-sme-guide');
  const one = await call('GET', '/public/posts/website-development-cost-uk', null, { auth: false });
  assert.ok(toBlocks(one.json.body).filter((b) => b[0] === 'h2').length > 3);
  assert.equal(one.json.faqs.length, 4);

  const created = await call('POST', '/admin/posts', { title: 'Hello World Guide', body: '## Intro\n\nText [link](https://example.com).\n\n- one\n- two', status: 'draft', tags: ['A', 'B'] });
  assert.equal(created.status, 201);
  assert.equal(created.json.slug, 'hello-world-guide');
  assert.equal((await call('GET', '/public/posts/hello-world-guide', null, { auth: false })).status, 404);
  const upd = await call('PUT', `/admin/posts/${created.json.id}`, { status: 'published' });
  assert.ok(upd.json.published_at);
  assert.equal((await call('GET', '/public/posts/hello-world-guide', null, { auth: false })).status, 200);
  const dupe = await call('POST', '/admin/posts', { title: 'Hello World Guide' });
  assert.equal(dupe.json.slug, 'hello-world-guide-2');
  const badField = await call('POST', '/admin/posts', { title: '', status: 'nope' });
  assert.equal(badField.status, 422);
  assert.ok(badField.json.fields.title && badField.json.fields.status);
});

test('projects', async () => {
  const pub = await call('GET', '/public/projects', null, { auth: false });
  assert.equal(pub.json.length, 23);
  assert.equal(pub.json[0].l, 'Live client site');
  const svs = (await call('GET', '/admin/projects?q=SVS')).json.rows[0];
  await call('PUT', `/admin/projects/${svs.id}`, { challenge: 'Customers could not see prices.', results: ['Quotes online'] });
  const detail = await call('GET', `/public/projects/${svs.slug}`, null, { auth: false });
  assert.equal(detail.json.challenge, 'Customers could not see prices.');
  assert.deepEqual(detail.json.results, ['Quotes online']);
});

test('hiring: job, application with CV, pipeline', async () => {
  const job = await call('POST', '/admin/jobs', { title: 'Senior React Developer', department: 'Engineering', status: 'open', requirements: ['5 years React', 'TypeScript'] });
  assert.equal(job.status, 201);
  const pubJobs = await call('GET', '/public/jobs', null, { auth: false });
  assert.equal(pubJobs.json[0].slug, 'senior-react-developer');

  const fd = new FormData();
  fd.append('job', 'senior-react-developer'); fd.append('name', 'Ada Tester'); fd.append('email', 'ada@example.test');
  fd.append('cv', new Blob([Buffer.from('%PDF-1.4\n%test\n')], { type: 'application/pdf' }), 'Ada CV.pdf');
  const apply = await call('POST', '/public/applications', fd, { auth: false });
  assert.equal(apply.status, 201, JSON.stringify(apply.json));

  const fake = new FormData();
  fake.append('name', 'Bad File'); fake.append('email', 'bad@example.test');
  fake.append('cv', new Blob([Buffer.from('MZ not a pdf')], { type: 'application/pdf' }), 'cv.pdf');
  assert.equal((await call('POST', '/public/applications', fake, { auth: false })).status, 422);

  const apps = await call('GET', `/admin/applications?job=${job.json.id}`);
  assert.equal(apps.json.total, 1);
  const a = apps.json.rows[0];
  assert.equal((await call('PATCH', `/admin/applications/${a.id}`, { stage: 'interview', rating: 4 })).json.stage, 'interview');
  assert.equal((await call('POST', `/admin/applications/${a.id}/notes`, { text: 'Strong portfolio' })).json.notes.length, 1);
  const cv = await call('GET', `/admin/applications/${a.id}/cv`, null, { raw: true });
  assert.equal(cv.status, 200);
  assert.match(await cv.text(), /^%PDF/);
  const jobs = await call('GET', '/admin/jobs');
  assert.equal(jobs.json.rows[0].applicants, 1);
});

test('enquiries', async () => {
  const sent = await call('POST', '/public/enquiries', { name: 'Sam Buyer', email: 'sam@example.test', message: 'We need a new website', service: 'Website' }, { auth: false });
  assert.equal(sent.status, 201);
  const list = await call('GET', '/admin/enquiries');
  assert.equal(list.json.total, 1);
  const e = list.json.rows[0];
  assert.equal((await call('PATCH', `/admin/enquiries/${e.id}`, { status: 'contacted', assigned_to: 1 })).json.status, 'contacted');
  const csv = await call('GET', '/admin/enquiries/export.csv', null, { raw: true });
  assert.match(await csv.text(), /Sam Buyer/);
  const dash = await call('GET', '/admin/dashboard');
  assert.equal(dash.json.kpis.jobsOpen, 1);
  assert.equal(dash.json.enqDays.length, 30);
});

test('team roles', async () => {
  const pw2 = `e${randomBytes(9).toString('hex')}7`;
  const ed = await call('POST', '/admin/users', { name: 'Eddie Editor', email: 'editor@example.test', role: 'editor', password: pw2 });
  assert.equal(ed.status, 201);
  assert.equal((await call('POST', '/admin/users', { name: 'Weak', email: 'weak@example.test', role: 'hr', password: 'short' })).status, 422);
  assert.equal((await call('PATCH', '/admin/users/1', { active: false })).status, 422); // cannot switch off yourself
  const ownerCookie = cookie;
  cookie = '';
  await call('POST', '/admin/auth/login', { email: 'editor@example.test', password: pw2 });
  assert.equal((await call('GET', '/admin/posts')).status, 200);
  assert.equal((await call('GET', '/admin/jobs')).status, 403);
  assert.equal((await call('GET', '/admin/users')).status, 403);
  cookie = ownerCookie;
  await call('PATCH', `/admin/users/${ed.json.id}`, { active: false });
  const audit = await call('GET', '/admin/audit');
  assert.ok(audit.json.total > 5);
});

test('lockout after five wrong passwords', async () => {
  for (let i = 0; i < 5; i++) await call('POST', '/admin/auth/login', { email: 'owner@example.test', password: `wrong${i}xx99` }, { auth: false });
  assert.equal((await call('POST', '/admin/auth/login', { email: 'owner@example.test', password: pw }, { auth: false })).status, 423);
});
