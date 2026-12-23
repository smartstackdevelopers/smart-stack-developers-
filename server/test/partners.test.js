/* Commission-based marketers, end to end: registration → approval → sign-in → leads (duplicates,
   self-referral, privacy) → sales work → conversion → project → verified payments → commission
   (instalments, overpayment, refund, fixed rates, campaign) → approval → payout → reports. */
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
const { runPartnerReminders } = await import('../src/routes/partnersAdmin.js');

const ORIGIN = 'http://localhost:5190';
const pw = `t${randomBytes(9).toString('hex')}9`; // staff, made up for this run only
const mpw = `Mk${randomBytes(6).toString('hex')}7z`; // marketers, made up for this run only
let server; let base;
const jar = {};
async function call(who, method, path, body, { header, cookie } = {}) {
  const partner = path.startsWith('/partner');
  const h = { origin: ORIGIN, 'x-requested-with': header || (partner ? 'ss-partner' : 'ss-admin') };
  if (cookie !== undefined) h.cookie = cookie; else if (jar[who]) h.cookie = jar[who];
  if (body) h['content-type'] = 'application/json';
  const r = await fetch(base + path, { method, headers: h, body: body ? JSON.stringify(body) : undefined });
  const set = r.headers.get('set-cookie');
  if (set && who) jar[who] = set.split(';')[0];
  const text = await r.text();
  let json; try { json = JSON.parse(text); } catch { json = text; }
  return { status: r.status, json };
}
const to = (m) => String(m.to?.address || m.to);
const APP = {
  name: 'Mina Marketer', phone: '+92 300 1234567', whatsapp: '+92 300 1234567', country: 'Pakistan', city: 'Lahore', address: 'Gulberg',
  experience: 'Five years selling web projects to small businesses.', skills: ['Sales', 'LinkedIn outreach'], social: ['https://www.linkedin.com/in/mina'],
  portfolio: '', sales_experience: 'Closed 30 website deals.', channels: ['LinkedIn', 'Referrals'], intro: 'I know many clinic and shop owners who need websites.', terms: true,
};
let A; let B; let leadA; let project;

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
after(async () => { server.close(); await db.close(); });

test('1. registration: checks, application number, team notified', async () => {
  assert.equal((await call(null, 'POST', '/partner/register', { ...APP, email: 'mina@example.test', password: mpw }, { header: 'nope' })).status, 403, 'needs the portal header');
  assert.equal((await call(null, 'POST', '/partner/register', { ...APP, email: 'mina@example.test', password: mpw, terms: false })).status, 422);
  assert.equal((await call(null, 'POST', '/partner/register', { ...APP, email: 'mina@example.test', password: 'short' })).status, 422);
  assert.equal((await call(null, 'POST', '/partner/register', { ...APP, email: 'mina@example.test', password: mpw, skills: [] })).status, 422);
  outbox.length = 0;
  const r = await call(null, 'POST', '/partner/register', { ...APP, email: 'mina@example.test', password: mpw });
  assert.equal(r.status, 201);
  assert.match(r.json.appNo, /^MKA-\d{4}-0001$/);
  assert.ok(outbox.some((m) => /New marketer application MKA-/.test(m.subject)), 'the team is told');
  assert.ok(outbox.some((m) => to(m) === 'mina@example.test'), 'the applicant gets a receipt');
  assert.equal((await call(null, 'POST', '/partner/register', { ...APP, email: 'mina@example.test', password: mpw })).status, 409);
  const b = await call(null, 'POST', '/partner/register', { ...APP, name: 'Bilal Broker', email: 'bilal@example.test', phone: '+44 7700 900111', whatsapp: '', password: mpw });
  assert.equal(b.status, 201);
  const c = await call(null, 'POST', '/partner/register', { ...APP, name: 'Rex Reject', email: 'rex@example.test', phone: '+44 7700 900222', password: mpw });
  assert.equal(c.status, 201);
});

test('2. review: more information, approval, rejection; only approved marketers get the dashboard', async () => {
  assert.equal((await call('ed', 'GET', '/admin/partners/marketers?status=applications')).status, 403);
  const list = await call('sales', 'GET', '/admin/partners/marketers?status=applications');
  assert.equal(list.json.total, 3);
  const [mina, bilal, rex] = ['mina@example.test', 'bilal@example.test', 'rex@example.test'].map((e) => list.json.rows.find((r) => r.email === e));

  assert.equal((await call('mina', 'POST', '/partner/login', { email: 'mina@example.test', password: mpw })).status, 200, 'an applicant may sign in');
  assert.equal((await call('mina', 'GET', '/partner/me')).json.marketer.status, 'pending');
  assert.equal((await call('mina', 'GET', '/partner/dashboard')).status, 403, 'but not use the dashboard');

  assert.equal((await call('sales', 'POST', `/admin/partners/marketers/${mina.id}/decision`, { action: 'request_info' })).status, 422, 'a reason is needed');
  assert.equal((await call('sales', 'POST', `/admin/partners/marketers/${mina.id}/decision`, { action: 'request_info', note: 'Add your LinkedIn profile and a portfolio link.' })).status, 200);
  assert.equal((await call('mina', 'GET', '/partner/me')).json.marketer.reviewNote, 'Add your LinkedIn profile and a portfolio link.');
  const upd = await call('mina', 'PUT', '/partner/application', { ...APP, portfolio: 'https://mina.example.test' });
  assert.equal(upd.json.marketer.status, 'pending');

  outbox.length = 0;
  const ok = await call('sales', 'POST', `/admin/partners/marketers/${mina.id}/decision`, { action: 'approve' });
  assert.equal(ok.json.code, `MK${1000 + mina.id}`);
  assert.ok(outbox.some((m) => to(m) === 'mina@example.test' && /Welcome/.test(m.subject)));
  assert.equal((await call('sales', 'POST', `/admin/partners/marketers/${mina.id}/decision`, { action: 'approve' })).status, 422, 'cannot approve twice');
  await call('sales', 'POST', `/admin/partners/marketers/${bilal.id}/decision`, { action: 'approve' });
  assert.equal((await call('sales', 'POST', `/admin/partners/marketers/${rex.id}/decision`, { action: 'reject', note: 'No sales experience in our market.' })).status, 200);
  const rexLogin = await call('rex', 'POST', '/partner/login', { email: 'rex@example.test', password: mpw });
  assert.equal(rexLogin.status, 403);

  A = { id: mina.id, code: ok.json.code }; B = { id: bilal.id };
  assert.equal((await call('mina', 'POST', '/partner/login', { email: 'mina@example.test', password: mpw })).status, 200);
  assert.equal((await call('bilal', 'POST', '/partner/login', { email: 'bilal@example.test', password: mpw })).status, 200);
  const dash = await call('mina', 'GET', '/partner/dashboard');
  assert.equal(dash.status, 200);
  assert.match(dash.json.referralLink, new RegExp(`\\?mk=${A.code.toLowerCase()}$`));
  assert.equal((await call('mina', 'GET', '/partner/services')).json.services.length, 12);
});

test('3. sessions never cross: a marketer token is not a staff token, and the reverse', async () => {
  const token = jar.mina.split('=')[1];
  assert.equal((await call(null, 'GET', '/admin/auth/me', null, { cookie: `ss_admin=${token}` })).status, 401);
  assert.equal((await call(null, 'GET', '/admin/partners/overview', null, { cookie: `ss_admin=${token}` })).status, 401);
  const staffToken = jar.boss.split('=')[1];
  assert.equal((await call(null, 'GET', '/partner/me', null, { cookie: `ss_partner=${staffToken}` })).status, 401);
});

test('4. leads: duplicates, self-referral, privacy between marketers', async () => {
  const lead = { client_name: 'Dr Clare Clinic', company: 'Clare Clinic Ltd', email: 'clare@clareclinic.test', phone: '+44 20 7946 0001', country: 'United Kingdom', service_id: 1, budget: '£2,000', description: 'Needs a booking website for two clinics.', website: 'https://www.clareclinic.test' };
  assert.equal((await call('mina', 'POST', '/partner/leads', { ...lead, email: 'mina@example.test' })).status, 422, 'not yourself');
  assert.equal((await call('mina', 'POST', '/partner/leads', { client_name: 'X', description: 'short' })).status, 422);
  const r = await call('mina', 'POST', '/partner/leads', lead);
  assert.equal(r.status, 201);
  assert.match(r.json.lead_no, /^LD-\d{4}-\d{4}$/);
  assert.equal(r.json.status, 'new');
  leadA = r.json;
  assert.equal((await call('mina', 'POST', '/partner/leads', { ...lead, email: 'other@clareclinic.test' })).status, 409, 'same marketer, same company domain');

  const dup = await call('bilal', 'POST', '/partner/leads', { ...lead, email: 'info@clareclinic.test', phone: '' });
  assert.equal(dup.status, 201);
  assert.equal(dup.json.status, 'under_review');
  assert.equal(dup.json.under_check, true);
  assert.equal((await call('bilal', 'GET', `/partner/leads/${leadA.id}`)).status, 404, 'another marketer\'s lead is invisible');
  assert.equal((await call('bilal', 'GET', '/partner/leads')).json.rows.length, 1);

  const flags = await call('boss', 'GET', '/admin/partners/activity?flag=1');
  assert.ok(flags.json.rows.some((a) => a.action === 'self_referral'));
  assert.ok(flags.json.rows.some((a) => a.action === 'duplicate_lead'));
  assert.equal((await call('sales', 'GET', '/admin/partners/activity')).status, 403, 'the fraud log is for admins');
  const d = await call('sales', 'GET', `/admin/partners/leads/${dup.json.id}`);
  assert.equal(d.json.duplicates.leads[0].lead_no, leadA.lead_no);
  assert.equal((await call('sales', 'POST', `/admin/partners/leads/${dup.json.id}/status`, { status: 'rejected' })).status, 422, 'rejecting needs a reason');
  assert.equal((await call('sales', 'POST', `/admin/partners/leads/${dup.json.id}/status`, { status: 'rejected', note: 'Already registered by another marketer.' })).status, 200);
});

test('5. sales work the lead: assignment, follow-up, meeting, notes, status history, conversion', async () => {
  const sales = await db.one("SELECT id FROM users WHERE email = 'sales@example.test'");
  const ed = await db.one("SELECT id FROM users WHERE email = 'ed@example.test'");
  const l = (await call('sales', 'GET', `/admin/partners/leads/${leadA.id}`)).json;
  assert.equal((await call('sales', 'PUT', `/admin/partners/leads/${leadA.id}`, { ...l, assigned_to: ed.id })).status, 422, 'only the sales team');
  const meeting = new Date(Date.now() + 20 * 3600000).toISOString();
  const today = new Date().toISOString().slice(0, 10);
  assert.equal((await call('sales', 'PUT', `/admin/partners/leads/${leadA.id}`, { ...l, assigned_to: sales.id, follow_up_on: today, meeting_at: meeting })).status, 200);
  for (const s of ['contacted', 'qualified', 'meeting', 'proposal', 'negotiation']) assert.equal((await call('sales', 'POST', `/admin/partners/leads/${leadA.id}/status`, { status: s })).status, 200);
  await call('sales', 'POST', `/admin/partners/leads/${leadA.id}/notes`, { body: 'Client asked for a discount; internal only.', internal: true });
  await call('sales', 'POST', `/admin/partners/leads/${leadA.id}/notes`, { body: 'Proposal sent, they will decide on Friday.', internal: false });
  const mine = (await call('mina', 'GET', `/partner/leads/${leadA.id}`)).json;
  assert.equal(mine.status, 'negotiation');
  assert.equal(mine.salesperson, 'Sam Sales');
  assert.ok(mine.events.some((e) => /Proposal sent/.test(e.body)));
  assert.ok(!mine.events.some((e) => /discount/.test(e.body)), 'internal notes stay internal');
  assert.ok(mine.events.some((e) => e.to_status === 'proposal'));
  const notes = (await call('mina', 'GET', '/partner/notifications')).json;
  assert.ok(notes.some((n) => /Meeting booked/.test(n.title)));
  assert.equal((await call('sales', 'POST', `/admin/partners/leads/${leadA.id}/status`, { status: 'won' })).status, 200);
  const conv = await call('sales', 'POST', `/admin/partners/leads/${leadA.id}/convert`);
  assert.ok(conv.json.client_id);
  assert.equal((await call('sales', 'GET', `/admin/clients/${conv.json.client_id}`)).json.name, 'Dr Clare Clinic', 'reuses the existing Clients section');
  assert.ok((await call('mina', 'GET', '/partner/notifications')).json.some((n) => /Converted/.test(n.title)));
  assert.equal((await call('mina', 'GET', '/partner/clients')).json.length, 1);
});

test('6. project: admins only, rate copied from the rules, one project per lead', async () => {
  const body = { lead_id: leadA.id, title: 'Clinic booking website', contract_value: '2000', currency: 'USD', start_date: new Date().toISOString().slice(0, 10) };
  assert.equal((await call('sales', 'POST', '/admin/partners/projects', body)).status, 403);
  const r = await call('boss', 'POST', '/admin/partners/projects', body);
  assert.equal(r.status, 201);
  project = r.json;
  assert.match(project.project_no, /^PRJ-\d{4}-\d{4}$/);
  assert.equal(project.rate_type, 'percent');
  assert.equal(Number(project.rate), 10);
  assert.equal((await call('boss', 'POST', '/admin/partners/projects', body)).status, 409);
  const mine = (await call('mina', 'GET', '/partner/projects')).json;
  assert.equal(mine[0].full_commission, 200);
  assert.equal(mine[0].internal_notes, undefined, 'internal notes are not sent to marketers');
});

test('7. commission only on verified payments, per instalment, never twice, never above the full commission', async () => {
  const pay = async (amount, ref, refund = false) => (await call('boss', 'POST', `/admin/partners/projects/${project.id}/payments`, { amount, received_on: new Date().toISOString().slice(0, 10), method: 'Bank transfer', reference: ref, refund })).json;
  const p1 = await pay('1000', 'INV-1');
  assert.equal((await call('mina', 'GET', '/partner/commissions')).json.rows.length, 0, 'nothing before verification');
  assert.equal((await call('boss', 'POST', `/admin/partners/projects/${project.id}/payments`, { amount: '1000', received_on: new Date().toISOString().slice(0, 10), reference: 'inv-1' })).status, 409, 'same reference twice');
  const v1 = await call('boss', 'POST', `/admin/partners/payments/${p1.id}/verify`);
  assert.equal(Number(v1.json.commission.amount), 100);
  assert.equal(v1.json.commission.status, 'pending');
  assert.equal((await call('boss', 'POST', `/admin/partners/payments/${p1.id}/verify`)).status, 409, 'no second commission for one payment');
  assert.equal((await call('boss', 'DELETE', `/admin/partners/payments/${p1.id}`)).status, 422, 'verified payments stay');

  assert.equal((await call('boss', 'PUT', `/admin/partners/projects/${project.id}`, { ...project, contract_value: '3000' })).status, 422, 'value locked after a verified payment');
  const p2 = await pay('1000', 'INV-2');
  assert.equal(Number((await call('boss', 'POST', `/admin/partners/payments/${p2.id}/verify`)).json.commission.amount), 100);
  const p3 = await pay('500', 'EXTRA');
  const v3 = (await call('boss', 'POST', `/admin/partners/payments/${p3.id}/verify`)).json.commission;
  assert.equal(Number(v3.amount), 0);
  assert.equal(v3.status, 'cancelled', 'paying more than the contract earns nothing more');
  const total = await db.one("SELECT sum(amount) AS s FROM partner_commissions WHERE project_id = $1 AND status <> 'cancelled'", [project.id]);
  assert.equal(Number(total.s), 200);
});

test('8. approval, payout request, payment and history', async () => {
  assert.equal((await call('mina', 'POST', '/partner/payouts', { currency: 'USD', method: 'Wise', details: 'mina@wise.test' })).status, 422, 'nothing approved yet');
  const pend = (await call('boss', 'GET', `/admin/partners/commissions?status=pending&marketer=${A.id}`)).json.rows;
  assert.equal(pend.length, 2);
  assert.equal((await call('sales', 'POST', '/admin/partners/commissions/approve', { ids: pend.map((c) => c.id) })).status, 403);
  assert.equal((await call('boss', 'POST', '/admin/partners/commissions/approve', { ids: pend.map((c) => c.id) })).json.approved, 2);
  const bal = (await call('mina', 'GET', '/partner/commissions')).json.balances.find((b) => b.currency === 'USD');
  assert.deepEqual([bal.available, bal.pending, bal.paid, bal.earned], [200, 0, 0, 200]);

  assert.equal((await call('mina', 'POST', '/partner/payouts', { currency: 'USD', method: 'Crypto', details: '' })).status, 422, 'only offered methods');
  assert.equal((await call('mina', 'POST', '/partner/payouts', { currency: 'USD', method: 'Wise', details: 'my password is 1234' })).status, 422, 'no secrets');
  const req1 = await call('mina', 'POST', '/partner/payouts', { currency: 'USD', method: 'Wise', details: 'mina@wise.test' });
  assert.equal(req1.status, 201);
  assert.equal(Number(req1.json.amount), 200);
  assert.equal((await call('mina', 'POST', '/partner/payouts', { currency: 'USD', method: 'Wise', details: '' })).status, 422, 'nothing left to request');

  const po = req1.json;
  assert.equal((await call('boss', 'POST', `/admin/partners/payouts/${po.id}/paid`, { paid_on: new Date().toISOString().slice(0, 10), paid_method: 'Wise', reference: 'W-1' })).status, 422, 'approve first');
  assert.equal((await call('boss', 'POST', `/admin/partners/payouts/${po.id}/approve`)).status, 200);
  const paid = await call('boss', 'POST', `/admin/partners/payouts/${po.id}/paid`, { paid_on: new Date().toISOString().slice(0, 10), paid_method: 'Wise', reference: 'WISE-778899' });
  assert.equal(paid.json.status, 'paid');
  const hist = (await call('mina', 'GET', '/partner/payouts')).json;
  assert.equal(hist.rows[0].reference, 'WISE-778899');
  const after2 = hist.balances.find((b) => b.currency === 'USD');
  assert.deepEqual([after2.available, after2.paid], [0, 200]);
  assert.ok((await call('mina', 'GET', '/partner/notifications')).json.some((n) => /sent: USD 200.00/.test(n.title)));
  const csv = await call('mina', 'GET', '/partner/commissions.csv');
  assert.match(csv.json, /"Date","Project","Type"/);
  assert.match(csv.json, /"100","USD","paid"/);
});

test('9. refunds, adjustments and cancellations', async () => {
  // paid 2,500 on a 2,000 contract: giving back the extra 500 takes no commission back
  const r = await call('boss', 'POST', `/admin/partners/projects/${project.id}/payments`, { amount: '500', refund: true, received_on: new Date().toISOString().slice(0, 10), reference: 'REFUND-1' });
  const v = await call('boss', 'POST', `/admin/partners/payments/${r.json.id}/verify`);
  assert.equal(Number(v.json.commission.amount), 0, 'a refund of the overpaid part takes nothing back');
  // then 1,000 back: the client has paid 1,000 of 2,000, so the commission falls from 200 to 100
  const r2 = await call('boss', 'POST', `/admin/partners/projects/${project.id}/payments`, { amount: '1000', refund: true, received_on: new Date().toISOString().slice(0, 10), reference: 'REFUND-2' });
  const v2 = await call('boss', 'POST', `/admin/partners/payments/${r2.json.id}/verify`);
  assert.equal(Number(v2.json.commission.amount), -100);
  assert.equal(v2.json.commission.kind, 'refund');
  assert.equal((await call('boss', 'POST', `/admin/partners/projects/${project.id}/payments`, { amount: '99999', refund: true, received_on: new Date().toISOString().slice(0, 10) })).status, 422, 'cannot refund more than was paid');
  assert.equal((await call('boss', 'POST', `/admin/partners/commissions/${v2.json.commission.id}/cancel`, { reason: 'x' })).status, 422);
  const adj = await call('boss', 'POST', '/admin/partners/commissions/adjust', { marketer_id: A.id, currency: 'USD', amount: '25', reason: 'Bonus for the first project' });
  assert.equal(adj.json.status, 'approved');
  const audit = await db.rows("SELECT summary FROM audit_log WHERE entity = 'partner_commission' ORDER BY id");
  assert.ok(audit.some((a) => /Adjustment USD 25.00/.test(a.summary)));
});

test('10. fixed, marketer and campaign rates', async () => {
  const svc = (await call('boss', 'GET', '/admin/partners/services')).json.rows.find((s) => s.name === 'Mobile Application Development');
  assert.equal((await call('sales', 'PUT', `/admin/partners/services/${svc.id}`, { ...svc, rate_type: 'fixed', rate: '300' })).status, 403);
  assert.equal((await call('boss', 'PUT', `/admin/partners/services/${svc.id}`, { ...svc, rate_type: 'percent', rate: '150' })).status, 422);
  assert.equal((await call('boss', 'PUT', `/admin/partners/services/${svc.id}`, { ...svc, active: true, rate_type: 'fixed', rate: '300' })).status, 200);
  const lead = (await call('mina', 'POST', '/partner/leads', { client_name: 'Paul App', company: 'Paul Apps Ltd', email: 'paul@paulapps.test', service_id: svc.id, description: 'Wants an iPhone and Android app.' })).json;
  await call('sales', 'POST', `/admin/partners/leads/${lead.id}/status`, { status: 'won' });
  const p = (await call('boss', 'POST', '/admin/partners/projects', { lead_id: lead.id, title: 'Paul app', contract_value: '1500', currency: 'GBP' })).json;
  assert.deepEqual([p.rate_type, Number(p.rate)], ['fixed', 300]);
  const y = (await call('boss', 'POST', `/admin/partners/projects/${p.id}/payments`, { amount: '500', received_on: new Date().toISOString().slice(0, 10) })).json;
  assert.equal(Number((await call('boss', 'POST', `/admin/partners/payments/${y.id}/verify`)).json.commission.amount), 100, 'a third of the money, a third of the fixed £300');

  await call('boss', 'PUT', `/admin/partners/marketers/${A.id}/rate`, { rate_type: 'percent', rate: '15' });
  const today = new Date().toISOString().slice(0, 10);
  const web = (await call('boss', 'GET', '/admin/partners/services')).json.rows.find((s) => s.name === 'E-commerce Development');
  await call('boss', 'PUT', `/admin/partners/services/${web.id}`, { ...web, active: true, campaign_name: 'Winter shops', campaign_type: 'percent', campaign_rate: '20', campaign_from: today, campaign_until: today });
  const rates = (await call('mina', 'GET', '/partner/services')).json.services;
  assert.equal(rates.find((s) => s.id === web.id).rate.rate, 20, 'a running campaign wins');
  assert.equal(rates.find((s) => s.name === 'UI/UX Design').rate.rate, 15, 'then the marketer\'s own rate');
  assert.equal(rates.find((s) => s.id === svc.id).rate.rate, 15);
});

test('11. a visitor from a marketer\'s link becomes that marketer\'s lead', async () => {
  const r = await call(null, 'POST', '/public/enquiries', { name: 'Vera Visitor', email: 'vera@shop.test', message: 'We need an online shop.', service: 'Web', visit: { mk: A.code.toLowerCase() } }, { header: 'ss-admin' });
  assert.equal(r.status, 201);
  const l = await db.one("SELECT * FROM partner_leads WHERE email = 'vera@shop.test'");
  assert.equal(l.marketer_id, A.id);
  assert.equal(l.source, 'Referral link (website form)');
  assert.equal(l.status, 'new', 'its own enquiry does not make it a duplicate');
  assert.equal((await db.one('SELECT source FROM enquiries WHERE id = $1', [r.json.id])).source, 'Marketer referral');
  await call(null, 'POST', '/public/enquiries', { name: 'Mina', email: 'mina@example.test', message: 'Testing my own link.', visit: { mk: A.code.toLowerCase() } }, { header: 'ss-admin' });
  assert.equal(await db.one("SELECT 1 FROM partner_leads WHERE email = 'mina@example.test'"), null, 'own enquiries do not count');
});

test('12. tickets, resources, notifications', async () => {
  const t = await call('mina', 'POST', '/partner/tickets', { category: 'Commission', subject: 'When is the next payout?', body: 'I requested a payout yesterday.' });
  assert.equal(t.status, 201);
  assert.match(t.json.ticket_no, /^TK-/);
  assert.equal((await call('bilal', 'GET', `/partner/tickets/${t.json.id}`)).status, 404);
  assert.equal((await call('sales', 'POST', `/admin/partners/tickets/${t.json.id}/reply`, { body: 'It was paid today.' })).status, 201);
  const view = (await call('mina', 'GET', `/partner/tickets/${t.json.id}`)).json;
  assert.equal(view.status, 'answered');
  assert.equal(view.messages.length, 2);
  const res1 = await call('sales', 'POST', '/admin/partners/resources', { category: 'WhatsApp templates', title: 'First message', body: 'Hi {name}, we build websites...', active: true });
  assert.equal(res1.status, 201);
  await call('sales', 'POST', '/admin/partners/resources', { category: 'FAQ', title: 'Hidden draft', body: 'Not ready', active: false });
  const list = (await call('mina', 'GET', '/partner/resources')).json.rows;
  assert.deepEqual(list.map((r) => r.title), ['First message']);
  const unread = (await call('mina', 'GET', '/partner/me')).json.unread;
  assert.ok(unread > 0);
  await call('mina', 'POST', '/partner/notifications/read');
  assert.equal((await call('mina', 'GET', '/partner/me')).json.unread, 0);
});

test('13. reports and reminders', async () => {
  assert.equal((await call('sales', 'GET', '/admin/partners/reports')).status, 403);
  const r = (await call('boss', 'GET', '/admin/partners/reports')).json;
  assert.deepEqual([r.marketers.registered, r.marketers.rejected], [3, 1]);
  assert.equal(r.leads.leads, 4);
  assert.equal(r.leads.won, 2);
  assert.equal(r.leads.conversion, 50);
  const usd = r.projects.find((x) => x.currency === 'USD');
  assert.deepEqual([usd.projects, usd.revenue], [1, 2000]);
  const k = r.commissions.find((x) => x.currency === 'USD');
  assert.equal(k.paid, 200);
  const mina = r.byMarketer.find((x) => x.key === A.id);
  assert.deepEqual([mina.leads, mina.won, mina.conversion], [3, 2, 66.7]);
  assert.ok(r.byCountry.find((x) => x.key === 'United Kingdom'));
  assert.ok(r.byService.length >= 2);
  // commission shows in every breakdown, not only per marketer
  const sum = (rows) => rows.reduce((t, x) => t + (x.commission.USD || 0), 0);
  assert.equal(sum(r.byCountry), sum(r.byMarketer));
  assert.equal(sum(r.byService), sum(r.byMarketer));
  assert.ok(sum(r.byService) > 0);
  assert.equal(r.byPeriod.length, 1);
  const q = (await call('boss', 'GET', '/admin/partners/reports?period=quarter&marketer=' + B.id)).json;
  assert.equal(q.leads.leads, 1);
  assert.match(q.byPeriod[0].key, /^\d{4}-Q[1-4]$/);
  const csv = await call('boss', 'GET', '/admin/partners/reports.csv?table=countries');
  assert.match(csv.json, /"Country","Leads"/);

  outbox.length = 0;
  const run = await runPartnerReminders({ force: true });
  assert.equal(run.sent, true);
  assert.match(outbox.at(-1).text, /Client meetings in the next 2 days/);
  assert.doesNotMatch(outbox.at(-1).text, /Follow-ups due/, 'a won lead needs no follow-up');
  assert.ok((await db.rows("SELECT 1 FROM partner_lead_events WHERE kind = 'meeting_reminder'")).length >= 1, 'meeting reminders reach the marketer');
  const ov = (await call('sales', 'GET', '/admin/partners/overview')).json;
  assert.equal(ov.money, null, 'sales do not see money');
  assert.ok((await call('boss', 'GET', '/admin/partners/overview')).json.money.length >= 1);
});

test('14. suspension ends the session; lockout after wrong passwords', async () => {
  assert.equal((await call('sales', 'POST', `/admin/partners/marketers/${B.id}/decision`, { action: 'suspend', note: 'Duplicate leads' })).status, 403, 'admins only');
  assert.equal((await call('boss', 'POST', `/admin/partners/marketers/${B.id}/decision`, { action: 'suspend', note: 'Submitting leads already registered by others.' })).status, 200);
  assert.equal((await call('bilal', 'GET', '/partner/dashboard')).status, 401);
  for (let i = 0; i < 5; i += 1) await call('x', 'POST', '/partner/login', { email: 'mina@example.test', password: 'wrong-password-1' });
  assert.equal((await call('x', 'POST', '/partner/login', { email: 'mina@example.test', password: mpw })).status, 423);
  assert.ok((await db.rows("SELECT 1 FROM partner_activity WHERE action = 'locked' AND flag")).length === 1);
});
