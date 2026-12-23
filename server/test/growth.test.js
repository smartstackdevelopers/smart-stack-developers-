/* Marketing tools: lead sources, referrals, the cost calculator, the welcome series,
   service + city pages, events, counted website actions and share images. Mail stays in memory. */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const tmp = mkdtempSync(join(tmpdir(), 'ss-growth-'));
process.env.DEV_DATA_DIR = 'memory://';
process.env.UPLOAD_DIR = tmp;
process.env.MAIL_TRANSPORT = 'json';

const { db } = await import('../src/db.js');
const { migrate } = await import('../src/migrate.js');
const { hashPassword } = await import('../src/auth.js');
const { createApp } = await import('../src/app.js');
const { channelOf, estimate, CALC_DEFAULTS } = await import('../src/leads.js');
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
  await call('boss', 'PUT', '/admin/marketing/mail-settings', { host: 'smtp.example.test', port: 465, user: 'u', fromEmail: 'info@example.test', fromName: 'Smart Stack', dailyLimit: 100, gapSeconds: 5, footer: 'Smart Stack Developers Ltd', workHours: false, password: `x${randomBytes(6).toString('hex')}` });
});
after(async () => { server.close(); await db.close(); rmSync(tmp, { recursive: true, force: true }); });

test('channels: referral, email, ads, LinkedIn, search, AI, other sites, direct', () => {
  assert.equal(channelOf({ ref: 'acme-1' }), 'Referral');
  assert.equal(channelOf({ utm_source: 'email', utm_medium: 'email' }), 'Email');
  assert.equal(channelOf({ utm_source: 'google', utm_medium: 'cpc' }), 'Paid ads');
  assert.equal(channelOf({ referrer: 'https://www.linkedin.com/feed/' }), 'LinkedIn');
  assert.equal(channelOf({ utm_source: 'linkedin', utm_medium: 'social' }), 'LinkedIn');
  assert.equal(channelOf({ referrer: 'https://www.google.co.uk/' }), 'Search');
  assert.equal(channelOf({ referrer: 'https://chatgpt.com/' }), 'AI assistants');
  assert.equal(channelOf({ referrer: 'https://clutch.co/profile/x' }), 'Directories');
  assert.equal(channelOf({ referrer: 'https://someblog.example/post' }), 'Other websites');
  assert.equal(channelOf({ utm_source: 'podcast_ad' }), 'Podcast_Ad');
  assert.equal(channelOf({}), 'Direct');
});

test('calculator sums: base × size + extras, design and rush, rounded ranges', () => {
  const e = estimate({ type: 'website', size: 's' }, CALC_DEFAULTS);
  assert.equal(e.low, 3000); // 3500 × 0.85 = 2975 → 3000
  assert.equal(e.high, 4500); // 3500 × 1.30 = 4550 → 4500
  const big = estimate({ type: 'webapp', size: 'm', extras: ['accounts', 'payments', 'nope'], design: 'custom', rush: true }, CALC_DEFAULTS);
  assert.deepEqual(big.answers.extras, ['accounts', 'payments']);
  const total = (15000 * 1.7 + 2500 + 2000) * 1.25 * 1.25;
  assert.equal(big.low, Math.round((total * 0.85) / 500) * 500);
  assert.ok(big.weeksHigh > big.weeksLow);
  assert.equal(estimate({ type: 'spaceship' }, CALC_DEFAULTS), null);
});

test('calculator: estimate saved as an enquiry with its source, printable page, closed when switched off', async () => {
  const opts = await call('anon', 'GET', '/public/calculator');
  assert.equal(opts.status, 200);
  assert.equal(opts.json.open, true);
  assert.ok(opts.json.options.types.length >= 5);
  const before = outbox.length;
  const r = await call('anon', 'POST', '/public/estimates', {
    name: 'Cara Calc', email: 'cara@example.test', company: 'Calc Ltd', answers: { type: 'shop', size: 'm', extras: ['payments'] },
    visit: { utm_source: 'linkedin', utm_medium: 'social', utm_campaign: 'jan-launch', landing: '/cost-calculator', referrer: 'javascript:alert(1)' },
  });
  assert.equal(r.status, 201, JSON.stringify(r.json));
  assert.equal(r.json.emailed, true);
  assert.ok(r.json.low < r.json.high);
  assert.ok(outbox.slice(before).some((m) => m.to.includes('cara@example.test') && /estimate/.test(m.text)));
  const enq = await db.one("SELECT * FROM enquiries WHERE email = 'cara@example.test'");
  assert.equal(enq.source, 'LinkedIn');
  assert.equal(enq.utm.utm_campaign, 'jan-launch');
  assert.equal(enq.utm.referrer, undefined, 'only http(s) referrers are kept');
  assert.equal(enq.service, 'Website');
  assert.equal(enq.page, '/cost-calculator');
  const pageHtml = await fetch(`${base}/public/estimate/${tokenOf(r.json.url)}`);
  assert.equal(pageHtml.status, 200);
  const html = await pageHtml.text();
  assert.match(html, /Cara Calc/);
  assert.match(html, /not a quote/);
  assert.equal((await fetch(`${base}/public/estimate/${'a'.repeat(36)}`)).status, 404);
  assert.equal((await call('anon', 'POST', '/public/estimates', { name: 'No Type', email: 'x@example.test', answers: {} })).status, 422);
  const s = (await call('boss', 'GET', '/admin/settings')).json.calculator;
  assert.equal((await call('boss', 'PUT', '/admin/settings/calculator', { ...s, open: false })).status, 200);
  assert.equal((await call('anon', 'POST', '/public/estimates', { name: 'Late Larry', email: 'l@example.test', answers: { type: 'ai' } })).status, 409);
  assert.equal((await call('boss', 'PUT', '/admin/settings/calculator', { ...s, sizeM: 300, sizeL: 200 })).status, 422);
  assert.equal((await call('boss', 'PUT', '/admin/settings/calculator', s)).status, 200);
  const list = await call('sales', 'GET', '/admin/estimates');
  assert.equal(list.json.rows[0].name, 'Cara Calc');
  assert.equal(list.json.rows[0].token, undefined);
});

test('lead sources: contact form and bookings record the channel; the report adds up won value', async () => {
  const r = await call('anon', 'POST', '/public/enquiries', { name: 'Gina Google', email: 'gina@example.test', message: 'We need a new site', service: 'Website', visit: { referrer: 'https://www.google.com/' } });
  assert.equal(r.status, 201);
  const id = r.json.id;
  assert.equal((await db.one('SELECT source FROM enquiries WHERE id = $1', [id])).source, 'Search');
  await call('sales', 'PATCH', `/admin/enquiries/${id}`, { value_gbp: 9000, status: 'won' });
  await call('anon', 'POST', '/public/enquiries', { name: 'Dee Direct', email: 'dee@example.test', message: 'Hello there' });
  const rep = await call('sales', 'GET', '/admin/lead-sources?days=30');
  assert.equal(rep.status, 200);
  const search = rep.json.rows.find((x) => x.source === 'Search');
  assert.equal(search.won, 1);
  assert.equal(search.won_value, 9000);
  assert.ok(rep.json.rows.find((x) => x.source === 'Direct'));
  assert.equal(rep.json.campaigns[0].campaign, 'jan-launch');
  assert.equal((await call('ed', 'GET', '/admin/lead-sources')).status, 403);
});

test('referral links: one code per client, enquiries through it are linked to the client', async () => {
  const c = await db.one("INSERT INTO clients (name, company, email) VALUES ('Rita Ref', 'Referral Works', 'rita@example.test') RETURNING id");
  const a = await call('sales', 'POST', `/admin/clients/${c.id}/referrals`);
  assert.equal(a.status, 200);
  assert.match(a.json.code, /^referralwo-[a-f0-9]{5}$/);
  assert.equal((await call('sales', 'POST', `/admin/clients/${c.id}/referrals`)).json.code, a.json.code, 'the same code again');
  await call('anon', 'POST', '/public/enquiries', { name: 'Fred Friend', email: 'fred@example.test', message: 'Rita sent me', visit: { ref: a.json.code.toUpperCase() } });
  await call('anon', 'POST', '/public/enquiries', { name: 'Fake Ref', email: 'fake@example.test', message: 'Made up code', visit: { ref: 'nobody-12345' } });
  const list = await call('sales', 'GET', `/admin/clients/${c.id}/referrals`);
  assert.equal(list.json.rows.length, 1);
  assert.equal(list.json.rows[0].name, 'Fred Friend');
  assert.equal((await db.one("SELECT source FROM enquiries WHERE email = 'fred@example.test'")).source, 'Referral');
  assert.equal((await db.one("SELECT source, referred_by FROM enquiries WHERE email = 'fake@example.test'")).referred_by, null);
});

test('welcome series: off by default, switched on it sends to new subscribers only, can be edited live, never deleted', async () => {
  const w = await db.one("SELECT * FROM campaigns WHERE automation = 'welcome'");
  assert.equal(w.status, 'draft');
  assert.equal(w.followups.length, 3);
  // someone confirms while it is off: nothing queued
  const signup = async (email) => {
    await call('anon', 'POST', '/public/subscribe', { email });
    const t = (await db.one('SELECT confirm_token FROM contacts WHERE email = $1', [email])).confirm_token;
    assert.equal((await call('anon', 'POST', `/public/subscribe/confirm/${t}`, null, { form: {} })).status, 200);
  };
  await signup('early@example.test');
  assert.equal(Number((await db.one('SELECT count(*)::int AS n FROM campaign_sends WHERE campaign_id = $1', [w.id])).n), 0);
  const on = await call('sales', 'POST', `/admin/marketing/campaigns/${w.id}/start`);
  assert.equal(on.status, 200, JSON.stringify(on.json));
  assert.equal(on.json.status, 'sending');
  assert.equal(on.json.queued, 0, 'switching on sends nothing to existing contacts');
  await signup('later@example.test');
  const q = await db.rows('SELECT email, step, status FROM campaign_sends WHERE campaign_id = $1', [w.id]);
  assert.deepEqual(q.map((x) => [x.email, x.step, x.status]), [['later@example.test', 0, 'queued']]);
  const before = outbox.length;
  assert.equal(await tick({ force: true }), 'sent-one');
  assert.ok(outbox.slice(before).some((m) => /Welcome to Smart Stack/.test(m.subject)));
  // the first follow-up waits 3 days, and the series stays on (not "done")
  const next = await db.one("SELECT step, send_after FROM campaign_sends WHERE campaign_id = $1 AND status = 'queued'", [w.id]);
  assert.equal(next.step, 1);
  assert.ok(new Date(next.send_after) > new Date(Date.now() + 2 * 86400000));
  assert.equal((await db.one('SELECT status FROM campaigns WHERE id = $1', [w.id])).status, 'sending');
  const edited = await call('sales', 'PUT', `/admin/marketing/campaigns/${w.id}`, { name: w.name, subject: 'Welcome aboard', body: w.body, followups: w.followups });
  assert.equal(edited.status, 200);
  assert.equal((await call('sales', 'POST', `/admin/marketing/campaigns/${w.id}/cancel`)).status, 422);
  assert.equal((await call('boss', 'DELETE', `/admin/marketing/campaigns/${w.id}`)).status, 422);
  assert.equal((await call('sales', 'POST', `/admin/marketing/campaigns/${w.id}/pause`)).json.status, 'paused');
});

test('email links to our own site carry utm tags', async () => {
  const { linkSig } = await import('../src/mailer.js');
  const { config } = await import('../src/config.js');
  await db.query("INSERT INTO campaign_sends (campaign_id, contact_id, email, status, token) SELECT id, NULL, 'x@example.test', 'sent', 'abcdefabcdefabcdefabcdef' FROM campaigns LIMIT 1");
  const own = `${config.siteUrl}/insights`;
  const r = await fetch(`${base}/public/c/abcdefabcdefabcdefabcdef?u=${encodeURIComponent(own)}&s=${linkSig('abcdefabcdefabcdefabcdef', own)}`, { redirect: 'manual' });
  assert.equal(r.status, 302);
  assert.match(r.headers.get('location'), /utm_source=email&utm_medium=email/);
  const other = 'https://example.org/page';
  const r2 = await fetch(`${base}/public/c/abcdefabcdefabcdefabcdef?u=${encodeURIComponent(other)}&s=${linkSig('abcdefabcdefabcdefabcdef', other)}`, { redirect: 'manual' });
  assert.equal(r2.headers.get('location'), other);
});

test('service + city pages: drafts hidden, published ones listed and readable, editors only', async () => {
  const a = await call('ed', 'POST', '/admin/landing', { title: 'Web Development in Manchester', city: 'Manchester', service: 'web', intro: 'Websites for Manchester businesses.', body: '## Why us\nLocal meetings when you need them.', faqs: [['Do you meet in person?', 'Yes, by arrangement.']] });
  assert.equal(a.status, 201, JSON.stringify(a.json));
  assert.equal(a.json.slug, 'web-development-in-manchester');
  assert.equal((await call('anon', 'GET', '/public/landing/web-development-in-manchester')).status, 404, 'draft');
  await call('ed', 'PUT', `/admin/landing/${a.json.id}`, { status: 'published' });
  const list = await call('anon', 'GET', '/public/landing');
  assert.equal(list.json.length, 1);
  assert.equal(list.json[0].body, undefined, 'the list has no full text');
  const one = await call('anon', 'GET', '/public/landing/web-development-in-manchester');
  assert.equal(one.json.city, 'Manchester');
  assert.equal(one.json.faqs.length, 1);
  assert.equal((await call('sales', 'POST', '/admin/landing', { title: 'Nope' })).status, 403);
});

test('events: register, already registered, capacity, cancel own place, team email, CSV', async () => {
  const soon = new Date(Date.now() + 5 * 86400000).toISOString();
  const e = await call('sales', 'POST', '/admin/events', { title: 'AI for Small Firms', summary: 'A practical webinar', starts_at: soon, minutes: 45, place: 'Online (Zoom)', join_link: 'https://zoom.example.test/j/1', capacity: 2, status: 'published' });
  assert.equal(e.status, 201, JSON.stringify(e.json));
  const pub = await call('anon', 'GET', '/public/events');
  assert.equal(pub.json[0].slug, 'ai-for-small-firms');
  assert.equal((await call('anon', 'GET', '/public/events/ai-for-small-firms')).json.spotsLeft, 2);
  const before = outbox.length;
  const r1 = await call('anon', 'POST', '/public/events/ai-for-small-firms/register', { name: 'Ann Attend', email: 'ann@example.test', company: 'A Ltd' });
  assert.equal(r1.status, 201, JSON.stringify(r1.json));
  const mail = outbox.slice(before).find((m) => m.to.includes('ann@example.test'));
  assert.ok(mail?.icalEvent, 'calendar invite attached');
  assert.match(mail.text, /zoom\.example\.test/);
  assert.equal((await call('anon', 'POST', '/public/events/ai-for-small-firms/register', { name: 'Ann Attend', email: 'ann@example.test' })).json.already, true);
  assert.equal((await call('anon', 'POST', '/public/events/ai-for-small-firms/register', { name: 'Ben Booked', email: 'ben@example.test' })).status, 201);
  assert.equal((await call('anon', 'POST', '/public/events/ai-for-small-firms/register', { name: 'Cal Crowd', email: 'cal@example.test' })).status, 409, 'full');
  // Ann frees her place from the email link; then Cal fits
  const t = tokenOf(r1.json.manage);
  const page = await fetch(`${base}/public/e/${t}`);
  assert.match(await page.text(), /free my place/);
  const freed = await fetch(`${base}/public/e/${t}`, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: '' });
  assert.match(await freed.text(), /freed your place/);
  assert.equal((await call('anon', 'POST', '/public/events/ai-for-small-firms/register', { name: 'Cal Crowd', email: 'cal@example.test' })).status, 201);
  const signups = await call('sales', 'GET', `/admin/events/${e.json.id}/signups`);
  assert.deepEqual(signups.json.map((x) => x.status), ['cancelled', 'registered', 'registered']);
  const listed = await call('sales', 'GET', '/admin/events');
  assert.equal(listed.json.rows[0].registered, 2);
  const sent = await call('sales', 'POST', `/admin/events/${e.json.id}/email`, { subject: 'See you soon', body: 'Hi {{first_name}}, the link is above.' });
  assert.deepEqual(sent.json, { sent: 2, of: 2 });
  const csv = await call('sales', 'GET', `/admin/events/${e.json.id}/signups.csv`);
  assert.match(csv.json, /Ben Booked/);
  // a draft is not public
  await call('sales', 'POST', '/admin/events', { title: 'Secret Draft', starts_at: soon });
  assert.equal((await call('anon', 'GET', '/public/events/secret-draft')).status, 404);
  assert.equal((await call('anon', 'POST', '/public/events/secret-draft/register', { name: 'Zed', email: 'z@example.test' })).status, 409);
});

test('website actions are counted by name only; the notice bar and WhatsApp settings reach the site', async () => {
  const hit = (body) => fetch(`${base}/public/hit`, { method: 'POST', headers: { 'content-type': 'application/json', 'user-agent': 'Mozilla/5.0 Chrome/120' }, body: JSON.stringify(body) });
  await hit({ event: 'whatsapp' });
  await hit({ event: 'whatsapp' });
  await hit({ event: 'made-up' });
  const a = await call('boss', 'GET', '/admin/analytics?days=7');
  assert.deepEqual(a.json.actions.map((x) => [x.name, x.n]), [['whatsapp', 2]]);
  assert.equal(a.json.actions[0].label, 'WhatsApp button');
  assert.equal((await call('boss', 'PUT', '/admin/settings/site', { whatsappOn: true, whatsappNumber: '12' })).status, 422);
  assert.equal((await call('boss', 'PUT', '/admin/settings/site', { announce: 'New guide out', announceLink: 'javascript:alert(1)' })).status, 422);
  const ok = await call('boss', 'PUT', '/admin/settings/site', { announce: 'Free AI audit this month', announceLink: '/book', whatsappOn: true, whatsappNumber: '+44 7700 900123', whatsappText: 'Hi' });
  assert.equal(ok.status, 200, JSON.stringify(ok.json));
  const pub = await call('anon', 'GET', '/public/settings');
  assert.equal(pub.json.site.announce, 'Free AI audit this month');
  assert.equal(pub.json.site.whatsapp, 'https://wa.me/447700900123?text=Hi');
  await call('boss', 'PUT', '/admin/settings/site', { announce: 'Old news', announceUntil: '2020-01-01' });
  assert.equal((await call('anon', 'GET', '/public/settings')).json.site.announce, '', 'expired notice is hidden');
});

test('share images are saved as JPEG and served', async () => {
  const sharp = (await import('sharp')).default;
  const png = await sharp({ create: { width: 1200, height: 630, channels: 3, background: '#05193b' } }).png().toBuffer();
  const fd = new FormData();
  fd.append('file', new Blob([png], { type: 'image/png' }), 'share.png');
  const r = await fetch(`${base}/admin/media?format=jpeg`, { method: 'POST', headers: { origin: ORIGIN, 'x-requested-with': 'ss-admin', cookie: jar.boss }, body: fd });
  assert.equal(r.status, 201);
  const m = await r.json();
  assert.match(m.file, /\.jpg$/);
  const img = await fetch(`${base}/media/${m.file}`);
  assert.equal(img.status, 200);
  assert.match(img.headers.get('content-type'), /jpeg/);
  const p = await call('ed', 'POST', '/admin/posts', { title: 'Shared guide', focus_kw: 'website cost', share_image: m.url.replace('/api/v1/', '/api/v1/') });
  assert.equal(p.status, 201, JSON.stringify(p.json));
  assert.equal(p.json.focus_kw, 'website cost');
});
