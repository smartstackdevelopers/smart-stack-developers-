/* WhatsApp by hand and call reminders: numbers, website opt-ins (never implied), the team's
   list with consent notes, STOP, the sent log, and the email reminder an hour before a call. */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';

process.env.DEV_DATA_DIR = 'memory://';
process.env.MAIL_TRANSPORT = 'json';

const { db } = await import('../src/db.js');
const { migrate } = await import('../src/migrate.js');
const { hashPassword } = await import('../src/auth.js');
const { createApp } = await import('../src/app.js');
const { waNumber, sendCallReminders } = await import('../src/whatsapp.js');
const { outbox } = await import('../src/mailer.js');

const ORIGIN = 'http://localhost:5190';
const pw = `t${randomBytes(9).toString('hex')}9`; // made up for this run only
let server; let base;
const jar = {};
async function call(who, method, path, body) {
  const h = { origin: ORIGIN, 'x-requested-with': 'ss-admin' };
  if (jar[who]) h.cookie = jar[who];
  if (body) h['content-type'] = 'application/json';
  const r = await fetch(base + path, { method, headers: h, body: body ? JSON.stringify(body) : undefined });
  const set = r.headers.get('set-cookie');
  if (set) jar[who] = set.split(';')[0];
  const text = await r.text();
  let json; try { json = JSON.parse(text); } catch { json = text; }
  return { status: r.status, json };
}
const to = (m) => String(m.to?.address || m.to);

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

test('numbers: international, UK 07, 00 prefix, the form country box with a typed 0, junk', () => {
  assert.equal(waNumber('+44 7700 900123'), '447700900123');
  assert.equal(waNumber('07700 900123'), '447700900123');
  assert.equal(waNumber('0044 7700 900123'), '447700900123');
  assert.equal(waNumber('UK +44 07700 900123'), '447700900123');
  assert.equal(waNumber('PK +92 300 1234567'), '923001234567');
  assert.equal(waNumber('12345'), null);
  assert.equal(waNumber(''), null);
});

test('contact form: only the WhatsApp box puts someone on the WhatsApp list', async () => {
  const send = (email, phone, whatsapp) => call('anon', 'POST', '/public/enquiries', { name: 'Wendy Web', email, phone, service: 'Website', message: 'We need a new website', whatsapp });
  assert.equal((await send('no@example.test', 'UK +44 7700 900001', false)).status, 201);
  assert.equal(await db.one("SELECT 1 FROM wa_contacts WHERE phone = '447700900001'"), null);
  assert.equal((await send('yes@example.test', 'UK +44 07700 900002', true)).status, 201);
  const c = await db.one("SELECT * FROM wa_contacts WHERE phone = '447700900002'");
  assert.equal(c.status, 'opted_in');
  assert.match(c.consent, /contact form/);
  assert.equal(c.email, 'yes@example.test');
  // the email list is untouched: agreeing to WhatsApp is not agreeing to email
  assert.equal(await db.one("SELECT 1 FROM contacts WHERE email = 'yes@example.test'"), null);
});

test('the team list: marketing roles only, consent note required, no duplicates, STOP blocks sending', async () => {
  assert.equal((await call('ed', 'GET', '/admin/whatsapp/contacts')).status, 403);
  const no = await call('sales', 'POST', '/admin/whatsapp/contacts', { phone: '07700 900003', name: 'Paul' });
  assert.equal(no.status, 422);
  assert.ok(no.json.fields.consent);
  assert.equal((await call('sales', 'POST', '/admin/whatsapp/contacts', { phone: '123', consent: 'Asked at the event' })).json.fields.phone !== undefined, true);
  const add = await call('sales', 'POST', '/admin/whatsapp/contacts', { phone: '07700 900003', name: 'Paul Plumb', company: 'Plumb Ltd', consent: 'Asked for updates after our call on 3 Jan' });
  assert.equal(add.status, 201);
  assert.equal(add.json.phone, '447700900003');
  assert.equal((await call('sales', 'POST', '/admin/whatsapp/contacts', { phone: '+44 7700 900003', consent: 'Again by mistake' })).status, 409);

  const list = await call('sales', 'GET', '/admin/whatsapp/contacts?status=opted_in');
  assert.equal(list.status, 200);
  assert.ok(list.json.rows.some((r) => r.id === add.json.id));
  assert.equal(list.json.counts.sent_today, 0);

  const sent = await call('sales', 'POST', `/admin/whatsapp/contacts/${add.json.id}/sent`, { body: 'Hi Paul, a quick hello.' });
  assert.equal(sent.status, 200);
  assert.ok(sent.json.last_sent_at);
  assert.equal((await call('sales', 'GET', '/admin/whatsapp/contacts')).json.counts.sent_today, 1);
  const log = await call('sales', 'GET', '/admin/whatsapp/messages');
  assert.equal(log.json.rows[0].name, 'Paul Plumb');
  assert.equal(log.json.rows[0].sent_by, 'Sam Sales');

  assert.equal((await call('sales', 'POST', `/admin/whatsapp/contacts/${add.json.id}/replied`)).status, 200);
  assert.equal((await call('sales', 'POST', `/admin/whatsapp/contacts/${add.json.id}/status`, { status: 'opted_out' })).json.status, 'opted_out');
  assert.equal((await call('sales', 'POST', `/admin/whatsapp/contacts/${add.json.id}/sent`, { body: 'Hi again' })).status, 422);
  assert.equal((await call('sales', 'POST', `/admin/whatsapp/contacts/${add.json.id}/status`, { status: 'opted_in' })).status, 422);
  const back = await call('sales', 'POST', `/admin/whatsapp/contacts/${add.json.id}/status`, { status: 'opted_in', consent: 'Messaged us on 5 Feb asking for updates' });
  assert.equal(back.json.status, 'opted_in');
  assert.match(back.json.consent, /5 Feb/);
});

test('templates: two starters, add, edit, delete', async () => {
  const t = await call('sales', 'GET', '/admin/whatsapp/templates');
  assert.equal(t.json.length, 2);
  const n = await call('sales', 'POST', '/admin/whatsapp/templates', { name: 'Event invite', body: 'Hi {{first_name|there}}, join our free webinar.' });
  assert.equal(n.status, 201);
  assert.equal((await call('sales', 'PUT', `/admin/whatsapp/templates/${n.json.id}`, { name: 'Event invite', body: 'Hi {{first_name|there}}, join us.' })).json.body, 'Hi {{first_name|there}}, join us.');
  assert.equal((await call('sales', 'DELETE', `/admin/whatsapp/templates/${n.json.id}`)).status, 204);
});

test('bookings: WhatsApp reminder only when asked, logged once sent; email reminder an hour before, once', async () => {
  const slots = await call('anon', 'GET', '/public/booking/slots');
  const start = slots.json.days[0].slots[0].start;
  const b = await call('anon', 'POST', '/public/bookings', { name: 'Rita Remind', email: 'rita@example.test', phone: '07700 900004', start, wa_reminder: true });
  assert.equal(b.status, 201);
  const row = await db.one("SELECT * FROM bookings WHERE email = 'rita@example.test'");
  assert.equal(row.wa_reminder, true);
  const listed = (await call('sales', 'GET', '/admin/bookings')).json.rows.find((x) => x.id === row.id);
  assert.equal(listed.wa_reminder, true);
  const r = await call('sales', 'POST', `/admin/bookings/${row.id}/wa-reminded`, { body: 'Hi Rita, a reminder of your call.' });
  assert.equal(r.status, 200);
  assert.ok(r.json.wa_reminded_at);
  assert.equal((await db.one("SELECT kind FROM wa_messages WHERE booking_id = $1", [row.id])).kind, 'reminder');

  // no box ticked: no WhatsApp reminder
  const plain = await db.one("INSERT INTO bookings (name, email, phone, starts_at, token) VALUES ('Nora', 'nora@example.test', '07700 900005', now() + interval '3 days', 'tok-nora') RETURNING id");
  assert.equal((await call('sales', 'POST', `/admin/bookings/${plain.id}/wa-reminded`, { body: 'x' })).status, 422);

  // the email reminder: due in an hour, booked days ago → one email; booked just now → none
  await db.query("INSERT INTO bookings (name, email, starts_at, token, created_at) VALUES ('Dan Due', 'dan@example.test', now() + interval '60 minutes', 'tok-dan', now() - interval '2 days'), ('Lou Late', 'lou@example.test', now() + interval '50 minutes', 'tok-lou', now() - interval '5 minutes')");
  const before = outbox.length;
  assert.equal(await sendCallReminders(), 1);
  assert.equal(await sendCallReminders(), 0);
  const mails = outbox.slice(before);
  assert.equal(mails.length, 1);
  assert.equal(to(mails[0]), 'dan@example.test');
  assert.match(mails[0].subject, /Reminder: your call/);
  assert.match(mails[0].text, /\/b\/tok-dan/);
});
