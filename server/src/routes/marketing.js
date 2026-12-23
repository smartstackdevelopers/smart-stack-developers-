/* Email marketing in the admin: contacts, templates, campaigns and the mail settings. */
import { Router } from 'express';
import { randomBytes } from 'node:crypto';
import { db } from '../db.js';
import { audit } from '../audit.js';
import { requireAccess } from '../auth.js';
import { audienceCount, firstOfAudience, markReplied, queueCampaign, sentToday } from '../campaigns.js';
import { buildEmail, getMailSettings, inWorkHours, MAIL_DEFAULTS, publicMailSettings, saveMailPassword, sendMail, verifyMail } from '../mailer.js';
import { bad, clean, EMAIL_RE, HttpError, notFound, page } from '../util.js';
import { config } from '../config.js';

export const marketingRoutes = Router();
const id = (req) => Number(req.params.id) || 0;
const token = () => randomBytes(16).toString('hex');
// a plain explanation of why the mail server said no
function mailError(e, m = {}) {
  const login = e.code === 'EAUTH' || e.responseCode === 535;
  const gmail = /gmail\.com$/i.test(m.host || '');
  const said = String(e.response || e.message).slice(0, 200);
  if (!login && /domain is not verified/i.test(said)) return new HttpError(422, 'Resend accepted the key, but the domain is not verified yet. Open resend.com/domains, check the DNS records, press Verify, and try again when it shows Verified.');
  if (!login) return new HttpError(422, ['ECONNECTION', 'ETIMEDOUT', 'ESOCKET', 'EDNS'].includes(e.code) ? `Could not reach the mail server: ${said}` : `The mail server said no: ${said}`);
  if (/resend\.com$/i.test(m.host || '')) {
    return new HttpError(422, 'Resend refused the API key. Sign-in must be "resend", and the password box needs a Resend API key (starts with re_) with Sending access. Create a new key at resend.com/api-keys and paste it again.');
  }
  return new HttpError(422, gmail
    ? 'Gmail refused the sign-in (wrong password). Use an App Password: turn on 2-Step Verification, then Google Account → Security → App passwords. Your normal Gmail password does not work here.'
    : `The mail server (${m.host}) refused the sign-in for ${m.user}: the email or password is wrong. Check that you can sign in to that mailbox's webmail with the same password.`);
}
const tagList = (v) => [...new Set((Array.isArray(v) ? v : String(v || '').split(/[,;|]/)).map((t) => String(t).trim().toLowerCase().slice(0, 40)).filter(Boolean))].slice(0, 10);

/* ---------- mail settings (managers only) ---------- */
const mailSet = Router();
mailSet.use(requireAccess('settings'));
const MAIL_FIELDS = {
  host: { type: 'text', max: 120, required: true }, port: { type: 'int', min: 1, max: 65535, required: true },
  user: { type: 'text', max: 254, required: true }, fromName: { type: 'text', max: 80 }, fromEmail: { type: 'email' }, replyTo: { type: 'email' },
  dailyLimit: { type: 'int', min: 1, max: 2000, required: true }, gapSeconds: { type: 'int', min: 5, max: 3600, required: true },
  footer: { type: 'text', max: 300, required: true },
  signature: { type: 'long', max: 1000 }, showLogo: { type: 'bool' }, trackClicks: { type: 'bool', default: true },
  workHours: { type: 'bool', default: true }, workStart: { type: 'int', min: 0, max: 23, default: 9 }, workEnd: { type: 'int', min: 1, max: 24, default: 17 },
};
mailSet.get('/', async (_req, res) => res.json({ ...publicMailSettings(await getMailSettings()), sentToday: await sentToday() }));
mailSet.put('/', async (req, res) => {
  const d = clean(req.body, MAIL_FIELDS);
  if (d.workHours && d.workEnd <= d.workStart) throw bad('Check the working hours', { workEnd: 'Must be later than the start hour' });
  // the sign-in is usually an email; some services use a plain name (Resend: "resend")
  d.user = d.user.trim();
  // Resend's SMTP sign-in is always "resend"; an email typed there is the From address
  if (/(^|\.)resend\.com$/i.test(d.host.trim()) && d.user.toLowerCase() !== 'resend') {
    if (!d.fromEmail && EMAIL_RE.test(d.user)) d.fromEmail = d.user.toLowerCase();
    d.user = 'resend';
  }
  if (EMAIL_RE.test(d.user)) d.user = d.user.toLowerCase();
  else if (/[\s<>"]/.test(d.user)) throw bad('Check the sign-in', { user: 'Use the email address, or the sign-in name your mail service gives' });
  else if (!d.fromEmail) throw bad('Add the From address', { fromEmail: 'Needed when the sign-in is not an email, e.g. info@your-domain for Resend' });
  const gmail = /gmail\.com$/i.test(d.host);
  // Gmail shows App Passwords in groups with spaces; other passwords are kept exactly as typed
  const raw = typeof req.body?.password === 'string' ? req.body.password : '';
  const typed = gmail ? raw.replace(/\s+/g, '') : raw.trim();
  // Google App Passwords are 16 letters; anything else is the normal password, which Gmail refuses
  if (typed && gmail && !/^[a-z]{16}$/i.test(typed)) {
    throw bad('This is not a Google App Password', { password: 'Gmail needs an App Password: 16 small letters from Google Account → Security → App passwords. Your normal Gmail password will not work.' });
  }
  await db.query("INSERT INTO settings (key, value) VALUES ('mail', $1) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value", [JSON.stringify(d)]);
  // the password is only replaced when a new one is typed; "clear" removes it
  if (req.body?.clearPassword) await saveMailPassword('');
  else if (typed) await saveMailPassword(typed);
  await audit(req, 'update', 'settings', 'mail', 'Updated email sending settings');
  res.json({ ...publicMailSettings(await getMailSettings()), sentToday: await sentToday() });
});
mailSet.post('/test', async (req, res) => {
  const m = await getMailSettings();
  if (!m.ready) throw bad('Save the email address and app password first');
  try {
    await verifyMail(m);
    await sendMail({ to: req.user.email, subject: 'Test email from the Smart Stack admin', text: `This is a test from the admin's Email sending settings.\n\nIf you can read this, campaigns can be sent from ${m.fromEmail || m.user}.\n` }, m);
  } catch (e) { throw mailError(e, m); }
  await audit(req, 'create', 'settings', 'mail', `Sent a test email to ${req.user.email}`);
  res.json({ ok: true, to: req.user.email });
});
marketingRoutes.use('/mail-settings', mailSet);

/* everything below: managers and sales */
const mk = Router();
mk.use(requireAccess('marketing'));

/* ---------- contacts ---------- */
const CONTACT_FIELDS = {
  email: { type: 'email', required: true }, name: { type: 'text', max: 100 }, company: { type: 'text', max: 120 },
  website: { type: 'text', max: 200 }, source: { type: 'text', max: 80 }, notes: { type: 'long', max: 2000 },
};
mk.get('/contacts', async (req, res) => {
  const { page: p, size, offset } = page(req.query);
  const where = []; const args = [];
  if (req.query.q) { args.push(`%${String(req.query.q).slice(0, 100)}%`); where.push(`(email ILIKE $${args.length} OR name ILIKE $${args.length} OR company ILIKE $${args.length})`); }
  if (['pending', 'subscribed', 'unsubscribed', 'bounced'].includes(req.query.status)) { args.push(req.query.status); where.push(`status = $${args.length}`); }
  if (req.query.tag) { args.push(JSON.stringify([String(req.query.tag)])); where.push(`tags @> $${args.length}::jsonb`); }
  const w = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const total = Number((await db.one(`SELECT count(*)::int AS n FROM contacts ${w}`, args)).n);
  const rows = await db.rows(`SELECT id, email, name, company, website, tags, source, status, last_sent_at, replied_at, last_clicked_at, created_at FROM contacts ${w} ORDER BY created_at DESC, id DESC LIMIT $${args.length + 1} OFFSET $${args.length + 2}`, [...args, size, offset]);
  const counts = await db.rows('SELECT status, count(*)::int AS n FROM contacts GROUP BY status');
  const tags = await db.rows("SELECT t AS tag, count(*)::int AS n FROM contacts, jsonb_array_elements_text(tags) t WHERE status = 'subscribed' GROUP BY t ORDER BY 2 DESC, 1 LIMIT 60");
  res.json({ rows, total, page: p, size, counts, tags });
});
mk.get('/contacts/:id', async (req, res) => {
  const c = await db.one('SELECT * FROM contacts WHERE id = $1', [id(req)]);
  if (!c) throw notFound();
  const sends = await db.rows('SELECT s.status, s.step, s.sent_at, s.error, s.clicks, s.replied_at, c.name AS campaign FROM campaign_sends s JOIN campaigns c ON c.id = s.campaign_id WHERE s.contact_id = $1 ORDER BY s.id DESC LIMIT 20', [c.id]);
  res.json({ ...c, unsub_token: undefined, confirm_token: undefined, sends });
});
// they answered by email: stop their follow-ups and count the reply
mk.post('/contacts/:id/replied', async (req, res) => {
  const c = await db.one('SELECT id, email FROM contacts WHERE id = $1', [id(req)]);
  if (!c) throw notFound();
  const stopped = await markReplied(c.id);
  await audit(req, 'update', 'contact', c.id, `Marked ${c.email} as replied${stopped ? ` (${stopped} follow-up${stopped > 1 ? 's' : ''} stopped)` : ''}`);
  res.json({ ok: true, stopped });
});
// interested: hand them to sales as an enquiry
mk.post('/contacts/:id/enquiry', async (req, res) => {
  const c = await db.one('SELECT * FROM contacts WHERE id = $1', [id(req)]);
  if (!c) throw notFound();
  const note = String(req.body?.note || '').trim().slice(0, 2000);
  const last = await db.one("SELECT c.name FROM campaign_sends s JOIN campaigns c ON c.id = s.campaign_id WHERE s.contact_id = $1 AND s.status = 'sent' ORDER BY s.sent_at DESC LIMIT 1", [c.id]);
  const message = [`Interested after the email campaign${last ? ` "${last.name}"` : ''}.`, c.company && `Company: ${c.company}`, c.website && `Website: ${c.website}`, note].filter(Boolean).join('\n');
  const e = await db.one("INSERT INTO enquiries (name, email, message, page, service) VALUES ($1, $2, $3, 'Email campaign', NULL) RETURNING id",
    [c.name || c.email, c.email, message]);
  await db.query('UPDATE contacts SET tags = $2, updated_at = now() WHERE id = $1', [c.id, JSON.stringify(tagList([...(c.tags || []), 'interested']))]);
  await audit(req, 'create', 'enquiry', e.id, `Moved ${c.email} from email marketing to Enquiries`);
  res.status(201).json({ ok: true, enquiryId: e.id });
});
mk.post('/contacts', async (req, res) => {
  const d = clean(req.body, CONTACT_FIELDS);
  if (await db.one('SELECT id FROM contacts WHERE email = $1', [d.email])) throw bad('This email is already in your contacts', { email: 'Already added' });
  const c = await db.one('INSERT INTO contacts (email, name, company, website, source, notes, tags, unsub_token, created_by) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *',
    [d.email, d.name, d.company, d.website, d.source, d.notes, JSON.stringify(tagList(req.body?.tags)), token(), req.user.id]);
  await audit(req, 'create', 'contact', c.id, `Added contact ${c.email}`);
  res.status(201).json(c);
});
mk.patch('/contacts/:id', async (req, res) => {
  const old = await db.one('SELECT * FROM contacts WHERE id = $1', [id(req)]);
  if (!old) throw notFound();
  const { email: _e, ...fields } = CONTACT_FIELDS;
  const d = clean(req.body, fields, { partial: true });
  if ('tags' in (req.body || {})) d.tags = JSON.stringify(tagList(req.body.tags));
  if (req.body?.status !== undefined) {
    if (!['subscribed', 'unsubscribed'].includes(req.body.status)) throw bad('Unknown status');
    // someone who unsubscribed decides for themselves; the team cannot sign them up again
    if (req.body.status === 'subscribed' && old.status === 'unsubscribed') throw bad('This person unsubscribed. Only they can opt back in.');
    if (req.body.status === 'subscribed' && old.status === 'pending') throw bad('This sign-up is waiting for the person to confirm from their inbox.');
    d.status = req.body.status;
    if (d.status === 'unsubscribed') d.unsubscribed_at = new Date();
  }
  const keys = Object.keys(d);
  if (!keys.length) throw bad('Nothing to change');
  const c = await db.one(`UPDATE contacts SET ${keys.map((k, i) => `${k} = $${i + 2}`).join(', ')}, updated_at = now() WHERE id = $1 RETURNING *`, [old.id, ...keys.map((k) => d[k])]);
  await audit(req, 'update', 'contact', c.id, `Updated contact ${c.email}`);
  res.json(c);
});
mk.delete('/contacts/:id', async (req, res) => {
  const c = await db.one('DELETE FROM contacts WHERE id = $1 RETURNING email', [id(req)]);
  if (!c) throw notFound();
  await audit(req, 'delete', 'contact', id(req), `Deleted contact ${c.email}`);
  res.json({ ok: true });
});
// many at once (from a spreadsheet). New emails are added; existing ones only get empty fields
// filled and the extra tags; nobody's subscription status is changed.
mk.post('/contacts/import', async (req, res) => {
  const rows = Array.isArray(req.body?.rows) ? req.body.rows.slice(0, 5000) : [];
  if (!rows.length) throw bad('No rows to import');
  const extraTags = tagList(req.body?.tags);
  const source = String(req.body?.source || 'Import').slice(0, 80);
  let added = 0; let updated = 0; const invalid = [];
  for (const [i, r] of rows.entries()) {
    const email = String(r.email || '').trim().toLowerCase();
    if (!EMAIL_RE.test(email) || email.length > 254) { if (invalid.length < 20) invalid.push(i + 2); continue; }
    const name = String(r.name || '').trim().slice(0, 100);
    const company = String(r.company || '').trim().slice(0, 120);
    const website = String(r.website || '').trim().slice(0, 200);
    const tags = tagList([...tagList(r.tags), ...extraTags]);
    const old = await db.one('SELECT id, name, company, website, tags FROM contacts WHERE email = $1', [email]);
    if (old) {
      await db.query('UPDATE contacts SET name = $2, company = $3, website = $4, tags = $5, updated_at = now() WHERE id = $1',
        [old.id, old.name || name, old.company || company, old.website || website, JSON.stringify(tagList([...(old.tags || []), ...tags]))]);
      updated += 1;
    } else {
      await db.query('INSERT INTO contacts (email, name, company, website, tags, source, unsub_token, created_by) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)',
        [email, name, company, website, JSON.stringify(tags), source, token(), req.user.id]);
      added += 1;
    }
  }
  await audit(req, 'create', 'contact', null, `Imported contacts: ${added} new, ${updated} updated`);
  res.json({ added, updated, invalid: rows.length - added - updated, invalidRows: invalid });
});
// people who sent an enquiry through the website (they contacted us first)
mk.post('/contacts/from-enquiries', async (req, res) => {
  const list = await db.rows("SELECT DISTINCT ON (lower(email)) lower(email) AS email, name FROM enquiries WHERE status <> 'spam' ORDER BY lower(email), created_at DESC");
  let added = 0;
  for (const e of list) {
    const r = await db.query("INSERT INTO contacts (email, name, tags, source, unsub_token, created_by) VALUES ($1, $2, '[\"enquiry\"]', 'Website enquiry', $3, $4) ON CONFLICT (email) DO NOTHING RETURNING id", [e.email, e.name, token(), req.user.id]);
    added += r.rows.length;
  }
  await audit(req, 'create', 'contact', null, `Added ${added} contacts from website enquiries`);
  res.json({ added });
});

/* ---------- templates ---------- */
const TEMPLATE_FIELDS = { name: { type: 'text', max: 100, required: true }, subject: { type: 'text', max: 200 }, body: { type: 'long', max: 20000 } };
mk.get('/templates', async (_req, res) => res.json(await db.rows('SELECT * FROM email_templates ORDER BY updated_at DESC')));
mk.post('/templates', async (req, res) => {
  const d = clean(req.body, TEMPLATE_FIELDS);
  const t = await db.one('INSERT INTO email_templates (name, subject, body, created_by) VALUES ($1,$2,$3,$4) RETURNING *', [d.name, d.subject, d.body, req.user.id]);
  await audit(req, 'create', 'template', t.id, `Created email template "${t.name}"`);
  res.status(201).json(t);
});
mk.put('/templates/:id', async (req, res) => {
  const d = clean(req.body, TEMPLATE_FIELDS);
  const t = await db.one('UPDATE email_templates SET name = $2, subject = $3, body = $4, updated_at = now() WHERE id = $1 RETURNING *', [id(req), d.name, d.subject, d.body]);
  if (!t) throw notFound();
  await audit(req, 'update', 'template', t.id, `Updated email template "${t.name}"`);
  res.json(t);
});
mk.delete('/templates/:id', async (req, res) => {
  const t = await db.one('DELETE FROM email_templates WHERE id = $1 RETURNING name', [id(req)]);
  if (!t) throw notFound();
  await audit(req, 'delete', 'template', id(req), `Deleted email template "${t.name}"`);
  res.json({ ok: true });
});

/* ---------- campaigns ---------- */
const CAMPAIGN_FIELDS = { name: { type: 'text', max: 120, required: true }, subject: { type: 'text', max: 200 }, body: { type: 'long', max: 20000 } };
const COUNTS = `(SELECT count(*)::int FROM campaign_sends s WHERE s.campaign_id = campaigns.id AND s.status = 'queued') AS queued,
  (SELECT count(*)::int FROM campaign_sends s WHERE s.campaign_id = campaigns.id AND s.status = 'sent') AS sent,
  (SELECT count(*)::int FROM campaign_sends s WHERE s.campaign_id = campaigns.id AND s.status = 'failed') AS failed,
  (SELECT count(*)::int FROM campaign_sends s WHERE s.campaign_id = campaigns.id AND s.status = 'skipped') AS skipped,
  (SELECT count(*)::int FROM campaign_sends s JOIN contacts k ON k.id = s.contact_id WHERE s.campaign_id = campaigns.id AND k.status = 'unsubscribed' AND k.unsubscribed_at >= campaigns.started_at) AS unsubscribed,
  (SELECT count(*)::int FROM campaign_sends s WHERE s.campaign_id = campaigns.id AND s.step = 0 AND s.status = 'sent') AS reached,
  (SELECT count(DISTINCT s.contact_id)::int FROM campaign_sends s WHERE s.campaign_id = campaigns.id AND s.clicks > 0) AS clicked,
  (SELECT count(DISTINCT s.contact_id)::int FROM campaign_sends s WHERE s.campaign_id = campaigns.id AND s.replied_at IS NOT NULL) AS replied`;
const audienceIn = (b) => ({ tags: tagList(b?.audience?.tags) });
// up to three follow-ups, each a number of days after the previous email
function followupsIn(b) {
  const list = Array.isArray(b?.followups) ? b.followups.slice(0, 3) : [];
  return list.map((f, i) => {
    const days = Number(f?.days);
    if (!Number.isInteger(days) || days < 1 || days > 30) throw bad(`Follow-up ${i + 1}: choose 1 to 30 days`);
    const body = String(f?.body || '').trim().slice(0, 20000);
    return { days, subject: String(f?.subject || '').trim().slice(0, 200), body };
  });
}
// optional scheduled start (sent by the browser as an ISO time)
function sendAtIn(b) {
  if (!b?.sendAt) return null;
  const t = new Date(b.sendAt);
  if (Number.isNaN(t.getTime())) throw bad('Check the start time');
  if (t.getTime() > Date.now() + 90 * 86400000) throw bad('Choose a start time within 90 days');
  return t;
}
async function campaignOut(c) {
  const m = await getMailSettings();
  const last = c.status === 'paused' ? await db.one("SELECT error FROM campaign_sends WHERE campaign_id = $1 AND status IN ('queued', 'failed') AND error IS NOT NULL ORDER BY id DESC LIMIT 1", [c.id]) : null;
  const pauseReason = last ? (/^535|invalid login/i.test(last.error) ? 'login' : /domain is not verified/i.test(last.error) ? 'domain' : 'connection') : null;
  const nextDue = c.status === 'sending' ? await db.one("SELECT min(coalesce(send_after, now())) AS at FROM campaign_sends WHERE campaign_id = $1 AND status = 'queued'", [c.id]) : null;
  return {
    ...c, pauseReason, nextDue: nextDue?.at || null, audienceSize: await audienceCount(c.audience),
    mailReady: m.ready, dailyLimit: m.dailyLimit, gapSeconds: m.gapSeconds, sentToday: await sentToday(),
    workHours: m.workHours !== false, workStart: m.workStart, workEnd: m.workEnd, inWorkHours: inWorkHours(m),
  };
}
const load = async (req) => {
  const c = await db.one(`SELECT campaigns.*, ${COUNTS} FROM campaigns WHERE id = $1`, [id(req)]);
  if (!c) throw notFound();
  return c;
};

mk.get('/campaigns', async (req, res) => {
  const { page: p, size, offset } = page(req.query);
  const total = Number((await db.one('SELECT count(*)::int AS n FROM campaigns')).n);
  const rows = await db.rows(`SELECT campaigns.*, ${COUNTS} FROM campaigns ORDER BY (automation IS NOT NULL) DESC, created_at DESC LIMIT $1 OFFSET $2`, [size, offset]);
  const m = await getMailSettings();
  res.json({ rows, total, page: p, size, mailReady: m.ready, sentToday: await sentToday(), dailyLimit: m.dailyLimit, gapSeconds: m.gapSeconds,
    workHours: m.workHours !== false, workStart: m.workStart, workEnd: m.workEnd });
});
mk.post('/audience', async (req, res) => res.json({ count: await audienceCount(audienceIn(req.body)) }));
mk.get('/campaigns/:id', async (req, res) => res.json(await campaignOut(await load(req))));
mk.post('/campaigns', async (req, res) => {
  const d = clean(req.body, CAMPAIGN_FIELDS);
  const c = await db.one('INSERT INTO campaigns (name, subject, body, audience, followups, send_at, created_by) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *',
    [d.name, d.subject, d.body, JSON.stringify(audienceIn(req.body)), JSON.stringify(followupsIn(req.body)), sendAtIn(req.body), req.user.id]);
  await audit(req, 'create', 'campaign', c.id, `Created campaign "${c.name}"`);
  res.status(201).json(await campaignOut(await load({ params: { id: c.id } })));
});
mk.put('/campaigns/:id', async (req, res) => {
  const old = await load(req);
  // an automatic series can be improved while it runs: each email is read when it is sent
  if (!old.automation && !['draft', 'paused'].includes(old.status)) throw bad('Only a draft or paused campaign can be edited');
  const d = clean(req.body, CAMPAIGN_FIELDS);
  await db.query('UPDATE campaigns SET name = $2, subject = $3, body = $4, audience = $5, followups = $6, send_at = $7, updated_at = now() WHERE id = $1',
    [old.id, d.name, d.subject, d.body, JSON.stringify(audienceIn(req.body)), JSON.stringify(followupsIn(req.body)), sendAtIn(req.body)]);
  await audit(req, 'update', 'campaign', old.id, `Updated campaign "${d.name}"`);
  res.json(await campaignOut(await load(req)));
});
// how the email looks for one real contact (or a sample person)
mk.post('/campaigns/preview', async (req, res) => {
  const m = await getMailSettings();
  const sample = (await firstOfAudience(audienceIn(req.body))) || { name: 'Sarah Khan', company: 'Example Ltd', email: 'sarah@example.com', unsub_token: 'preview' };
  const e = buildEmail({ subject: String(req.body?.subject || ''), body: String(req.body?.body || '') }, sample, m);
  res.json({ to: sample.email, subject: e.subject, text: e.text, html: e.html });
});
mk.post('/campaigns/test', async (req, res) => {
  const m = await getMailSettings();
  if (!m.ready) throw bad('Set up Email sending in Settings first');
  const sample = (await firstOfAudience(audienceIn(req.body))) || { name: req.user.name, company: 'Your Company', email: req.user.email };
  const e = buildEmail({ subject: `[TEST] ${req.body?.subject || ''}`, body: String(req.body?.body || '') }, { ...sample, unsub_token: 'test' }, m);
  try { await sendMail({ ...e, to: req.user.email }, m); } catch (x) { throw mailError(x, m); }
  res.json({ ok: true, to: req.user.email });
});
mk.post('/campaigns/:id/start', async (req, res) => {
  const c = await load(req);
  if (!['draft', 'paused'].includes(c.status)) throw bad('This campaign has already finished');
  if (!c.subject.trim() || !c.body.trim()) throw bad('Write a subject and a message first');
  const emptyFollowup = (c.followups || []).findIndex((f) => !String(f.body || '').trim());
  if (emptyFollowup >= 0) throw bad(`Write the message for follow-up ${emptyFollowup + 1}, or remove it`);
  const m = await getMailSettings();
  if (!m.ready) throw bad('Set up Email sending in Settings first');
  // sign in first, so a wrong password shows here and not as a paused campaign
  try { await verifyMail(m); } catch (e) { throw mailError(e, m); }
  // emails that failed only because of the old sign-in problem get another go
  const retry = await db.query("UPDATE campaign_sends SET status = 'queued', error = NULL WHERE campaign_id = $1 AND status = 'failed' AND (error LIKE '535%' OR error ILIKE '%invalid login%' OR error ILIKE '%ECONN%' OR error ILIKE '%ETIMEDOUT%') RETURNING id", [c.id]);
  // the welcome series only goes to people who subscribe from now on: switching it on queues nobody
  const added = c.automation ? 0 : await queueCampaign(c);
  const queued = Number(c.queued) + retry.rows.length + added;
  if (!queued && !c.automation) throw bad('Nobody to send to: no subscribed contacts match this audience');
  await db.query("UPDATE campaigns SET status = 'sending', started_at = coalesce(started_at, now()), updated_at = now() WHERE id = $1", [c.id]);
  await audit(req, 'update', 'campaign', c.id, c.automation ? `Switched on "${c.name}"` : `Started campaign "${c.name}" (${queued} emails queued)`);
  res.json(await campaignOut(await load(req)));
});
mk.post('/campaigns/:id/pause', async (req, res) => {
  const c = await load(req);
  if (c.status !== 'sending') throw bad('This campaign is not sending');
  await db.query("UPDATE campaigns SET status = 'paused', updated_at = now() WHERE id = $1", [c.id]);
  await audit(req, 'update', 'campaign', c.id, `Paused campaign "${c.name}"`);
  res.json(await campaignOut(await load(req)));
});
mk.post('/campaigns/:id/cancel', async (req, res) => {
  const c = await load(req);
  if (c.automation) throw bad('Pause the welcome series instead: it cannot be stopped for good');
  if (!['sending', 'paused'].includes(c.status)) throw bad('Only a sending or paused campaign can be stopped');
  await db.query("UPDATE campaign_sends SET status = 'skipped', error = 'Campaign stopped' WHERE campaign_id = $1 AND status = 'queued'", [c.id]);
  await db.query("UPDATE campaigns SET status = 'cancelled', finished_at = now(), updated_at = now() WHERE id = $1", [c.id]);
  await audit(req, 'update', 'campaign', c.id, `Stopped campaign "${c.name}"`);
  res.json(await campaignOut(await load(req)));
});
mk.get('/campaigns/:id/sends', async (req, res) => {
  const { page: p, size, offset } = page(req.query);
  const args = [id(req)];
  let w = 'WHERE s.campaign_id = $1';
  if (['queued', 'sent', 'failed', 'skipped'].includes(req.query.status)) { args.push(req.query.status); w += ` AND s.status = $2`; }
  const total = Number((await db.one(`SELECT count(*)::int AS n FROM campaign_sends s ${w}`, args)).n);
  const rows = await db.rows(`SELECT s.id, s.contact_id, s.email, s.step, s.status, s.error, s.sent_at, s.send_after, s.clicks, s.replied_at, k.name, k.company, k.status AS contact_status
    FROM campaign_sends s LEFT JOIN contacts k ON k.id = s.contact_id ${w} ORDER BY s.sent_at DESC NULLS LAST, s.send_after NULLS FIRST, s.id LIMIT $${args.length + 1} OFFSET $${args.length + 2}`, [...args, size, offset]);
  res.json({ rows, total, page: p, size });
});

/* ---------- numbers for the dashboard ---------- */
mk.get('/stats', async (_req, res) => {
  const n = async (sql, args = []) => Number((await db.one(sql, args)).n);
  const [sent7, clicked7, replied7, signups30, subscribed, newsletter, pending] = await Promise.all([
    n("SELECT count(*)::int AS n FROM campaign_sends WHERE status = 'sent' AND sent_at >= now() - interval '7 days'"),
    n("SELECT count(DISTINCT contact_id)::int AS n FROM campaign_sends WHERE clicked_at >= now() - interval '7 days'"),
    n("SELECT count(DISTINCT contact_id)::int AS n FROM campaign_sends WHERE replied_at >= now() - interval '7 days'"),
    n("SELECT count(*)::int AS n FROM contacts WHERE consent_at >= now() - interval '30 days'"),
    n("SELECT count(*)::int AS n FROM contacts WHERE status = 'subscribed'"),
    n("SELECT count(*)::int AS n FROM contacts WHERE status = 'subscribed' AND tags ? 'newsletter'"),
    n("SELECT count(*)::int AS n FROM contacts WHERE status = 'pending'"),
  ]);
  const days = await db.rows(`SELECT to_char(d, 'YYYY-MM-DD') AS day,
      (SELECT count(*)::int FROM campaign_sends s WHERE s.status = 'sent' AND s.sent_at >= d AND s.sent_at < d + interval '1 day') AS sent
    FROM generate_series(date_trunc('day', now()) - interval '13 days', date_trunc('day', now()), interval '1 day') d ORDER BY d`);
  res.json({ sent7, clicked7, replied7, signups30, subscribed, newsletter, pending, days });
});
mk.delete('/campaigns/:id', async (req, res) => {
  const c = await load(req);
  if (c.automation) throw bad('The welcome series cannot be deleted. Pause it if you do not want it.');
  if (['sending', 'paused'].includes(c.status)) throw bad('Stop the campaign before deleting it');
  await db.query('DELETE FROM campaigns WHERE id = $1', [c.id]);
  await audit(req, 'delete', 'campaign', c.id, `Deleted campaign "${c.name}"`);
  res.json({ ok: true });
});

marketingRoutes.use(mk);

/* A draft newsletter for a newly published guide, for people who signed up on the website.
   It is only a draft: someone reads it and presses Start. */
export async function newsletterDraft(post, req) {
  const url = `${config.siteUrl}/insights/${post.slug}`;
  const body = [
    'Hi {{first_name|there}},',
    `We have just published a new guide: ${post.title}`,
    post.excerpt ? String(post.excerpt).trim() : '',
    `Read it here: ${url}`,
    'If you have a project in mind, just reply to this email.',
    'Best regards,\nSmart Stack Developers',
  ].filter(Boolean).join('\n\n');
  const c = await db.one('INSERT INTO campaigns (name, subject, body, audience, created_by) VALUES ($1, $2, $3, $4, $5) RETURNING id',
    [`Newsletter: ${post.title}`.slice(0, 120), String(post.title).slice(0, 200), body, JSON.stringify({ tags: ['newsletter'] }), req.user?.id || null]);
  await audit(req, 'create', 'campaign', c.id, `Prepared a newsletter draft for "${post.title}"`);
}
export { MAIL_DEFAULTS };
