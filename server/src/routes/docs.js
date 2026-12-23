/* Pages for people outside the team, opened from a private link:
   /q/<token> quotation, /invoice/<token>, /portal/<token> client portal,
   /offer/<token> offer letter, /review/<token> review form, /b/<token> booked call.
   The website passes these paths to the API (vercel.json), so they live on the site's domain. */
import express, { Router } from 'express';
import { db } from '../db.js';
import { audit } from '../audit.js';
import { config } from '../config.js';
import { sendMail } from '../mailer.js';
import { clientIp, limiter } from '../util.js';
import { getSettings } from './settings.js';
import { sendClientFile, totals } from './clients.js';
import { dateTime, esc, gbp, layout, letterhead, longDate, nl2br, sendPage, simplePage } from '../pages.js';

export const docRoutes = Router();
const form = express.urlencoded({ extended: false, limit: '8kb' });
const answerLimit = limiter(20, 10 * 60 * 1000);
const okToken = (t) => /^[a-f0-9]{36}$/.test(String(t || ''));
const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/London' });
const day = (d) => (d ? String(d instanceof Date ? d.toISOString() : d).slice(0, 10) : '');

async function notifyTeam(subject, text, to) {
  const s = await getSettings();
  sendMail({ to: to || s.company.email, subject, text: `${text}\n\n${config.siteUrl}/admin\n` })
    .catch((e) => { if (e.status !== 409) console.error('[docs] team alert failed:', e.message); });
}
const notFoundPage = async (res) => sendPage(res, simplePage((await getSettings()).company, 'Link not found', 'This link is not valid or has been withdrawn. Please contact us and we will send you a new one.'), 404);
const limited = (req) => !answerLimit(clientIp(req));

/* ---------- documents with lines (quotes and invoices) ---------- */
function linesTable(doc) {
  const t = totals(doc.items, doc.vat_rate);
  const vatRate = Number(doc.vat_rate);
  return `<table><thead><tr><th>Description</th><th class="r">Qty</th><th class="r">Unit price</th><th class="r">Amount</th></tr></thead><tbody>
${t.lines.map((l) => `<tr><td>${esc(l.text)}</td><td class="r">${esc(l.qty)}</td><td class="r">${gbp(Math.round(Number(l.price) * 100))}</td><td class="r">${gbp(l.amount)}</td></tr>`).join('')}
</tbody></table>
<table class="tot" style="width:auto;margin-left:auto;margin-top:12px"><tbody>
<tr><td>Subtotal</td><td class="r">${gbp(t.net)}</td></tr>
${vatRate ? `<tr><td>VAT at ${vatRate}%</td><td class="r">${gbp(t.vat)}</td></tr>` : ''}
<tr class="big"><td>Total${vatRate ? '' : ''}</td><td class="r">${gbp(t.total)}</td></tr></tbody></table>`;
}
const partyBox = (label, c) => `<div class="box"><div class="muted">${label}</div><b>${esc(c.client_name)}</b>${c.client_company ? `<br>${esc(c.client_company)}` : ''}${c.client_address ? `<br>${nl2br(c.client_address)}` : ''}${c.client_vat ? `<br>VAT ${esc(c.client_vat)}` : ''}${c.client_email ? `<br>${esc(c.client_email)}` : ''}</div>`;
const DOC_SQL = (table) => `SELECT d.*, c.name AS client_name, c.company AS client_company, c.address AS client_address, c.email AS client_email, c.vat_number AS client_vat
  FROM ${table} d JOIN clients c ON c.id = d.client_id WHERE d.token = $1`;

function quotePage(q, s, message = '') {
  const expired = q.status === 'sent' && q.valid_until && day(q.valid_until) < today();
  const banner = q.status === 'accepted' ? `<div class="banner ok">Accepted by ${esc(q.answered_name)} on ${longDate(q.answered_at)}. Thank you, we will be in touch about next steps.</div>`
    : q.status === 'declined' ? `<div class="banner no">Declined by ${esc(q.answered_name)} on ${longDate(q.answered_at)}.</div>`
    : q.status === 'draft' ? '<div class="banner info">Draft: this quotation has not been sent yet.</div>'
    : expired ? `<div class="banner no">This quotation expired on ${longDate(q.valid_until)}. Please contact us for an updated one.</div>` : '';
  const canAnswer = q.status === 'sent' && !expired;
  return layout({
    title: `Quotation ${q.number}`, company: s.company, print: true,
    body: `${letterhead(s.company, s.billing, `<h1>Quotation</h1><div class="muted">${esc(q.number)}<br>Date: ${longDate(q.sent_at || q.created_at)}${q.valid_until ? `<br>Valid until: ${longDate(q.valid_until)}` : ''}</div>`)}
${message}${banner}
<div class="grid">${partyBox('Prepared for', q)}<div class="box"><div class="muted">Project</div><b>${esc(q.title)}</b></div></div>
<h2>Scope and price</h2>${linesTable(q)}
${q.notes ? `<h2>Notes</h2><p>${nl2br(q.notes)}</p>` : ''}
${s.billing.terms ? `<h2>Terms</h2><p class="muted">${nl2br(s.billing.terms)}</p>` : ''}
${canAnswer ? `<form method="post" class="noprint box" style="margin-top:28px"><h2 style="margin-top:0">Your answer</h2>
<label for="n">Your full name</label><input id="n" name="name" required minlength="2" maxlength="100" autocomplete="name">
<label style="display:flex;gap:8px;font-weight:400"><input type="checkbox" name="agree" value="1" required style="width:auto"> I have authority to accept this quotation for ${esc(q.client_company || q.client_name)}.</label>
<div class="actions"><button class="btn" name="answer" value="accept">Accept quotation</button><button class="btn alt" name="answer" value="decline" formnovalidate>Decline</button></div>
<p class="muted">Questions first? Reply to our email or write to ${esc(s.company.email)}.</p></form>` : ''}`,
  });
}

docRoutes.get('/q/:token', async (req, res) => {
  if (!okToken(req.params.token)) return notFoundPage(res);
  const q = await db.one(DOC_SQL('quotes'), [req.params.token]);
  if (!q) return notFoundPage(res);
  sendPage(res, quotePage(q, await getSettings()));
});
docRoutes.post('/q/:token', form, async (req, res) => {
  if (!okToken(req.params.token)) return notFoundPage(res);
  const s = await getSettings();
  const q = await db.one(DOC_SQL('quotes'), [req.params.token]);
  if (!q) return notFoundPage(res);
  if (limited(req)) return sendPage(res, quotePage(q, s, '<div class="banner no">Too many tries. Please wait a few minutes.</div>'), 429);
  const answer = req.body?.answer === 'decline' ? 'declined' : req.body?.answer === 'accept' ? 'accepted' : '';
  const name = String(req.body?.name || '').replace(/\s+/g, ' ').trim().slice(0, 100);
  const expired = q.valid_until && day(q.valid_until) < today();
  if (q.status !== 'sent' || expired || !answer) return sendPage(res, quotePage(q, s));
  if (name.length < 2 || (answer === 'accepted' && req.body?.agree !== '1')) {
    return sendPage(res, quotePage(q, s, '<div class="banner no">Please type your full name and tick the box to accept. To decline, type your name and press Decline.</div>'), 422);
  }
  const r = await db.one("UPDATE quotes SET status = $2, answered_name = $3, answered_at = now(), updated_at = now() WHERE id = $1 AND status = 'sent' RETURNING *", [q.id, answer, name]);
  if (r && q.enquiry_id && answer === 'accepted') {
    await db.query("UPDATE enquiries SET status = 'won', closed_at = coalesce(closed_at, now()), follow_up_on = NULL, updated_at = now() WHERE id = $1 AND status NOT IN ('won', 'spam')", [q.enquiry_id]);
  }
  await audit({ ip: req.ip }, 'update', 'quote', q.id, `${name} ${answer} quote ${q.number}`);
  notifyTeam(`Quote ${q.number} ${answer} by ${q.client_name}`, `${name} ${answer} quotation ${q.number} ("${q.title}", ${gbp(totals(q.items, q.vat_rate).total)}).`);
  sendPage(res, quotePage({ ...q, ...(r || {}) }, s));
});

docRoutes.get('/invoice/:token', async (req, res) => {
  if (!okToken(req.params.token)) return notFoundPage(res);
  const i = await db.one(DOC_SQL('invoices'), [req.params.token]);
  if (!i) return notFoundPage(res);
  const s = await getSettings();
  const overdue = i.status === 'sent' && i.due_date && day(i.due_date) < today();
  const banner = i.status === 'paid' ? `<div class="banner ok">Paid on ${longDate(i.paid_at)}. Thank you.</div>`
    : i.status === 'void' ? '<div class="banner no">This invoice has been cancelled and does not need paying.</div>'
    : i.status === 'draft' ? '<div class="banner info">Draft: this invoice has not been issued yet.</div>'
    : overdue ? `<div class="banner no">Payment was due on ${longDate(i.due_date)}. If you have already paid, thank you, please ignore this note.</div>` : '';
  sendPage(res, layout({
    title: `Invoice ${i.number}`, company: s.company, print: true,
    body: `${letterhead(s.company, s.billing, `<h1>Invoice</h1><div class="muted">${esc(i.number)}<br>Date: ${longDate(i.issue_date)}${i.due_date ? `<br>Due: ${longDate(i.due_date)}` : ''}</div>`)}
${banner}
<div class="grid">${partyBox('Bill to', i)}<div class="box"><div class="muted">For</div><b>${esc(i.title)}</b></div></div>
<h2>Details</h2>${linesTable(i)}
${!Number(i.vat_rate) && !s.billing.vatRegistered ? '<p class="muted">No VAT charged: we are not VAT registered.</p>' : ''}
${i.status !== 'void' && i.status !== 'paid' ? `<h2>How to pay</h2><div class="box">${s.billing.bank ? nl2br(s.billing.bank) : `Please contact ${esc(s.company.email)} for payment details.`}<br><b>Reference: ${esc(i.number)}</b></div>` : ''}
${i.notes ? `<h2>Notes</h2><p>${nl2br(i.notes)}</p>` : ''}
${s.billing.terms ? `<h2>Terms</h2><p class="muted">${nl2br(s.billing.terms)}</p>` : ''}`,
  }));
});

/* ---------- client portal ---------- */
const STATUS_LABEL = { planning: 'Planning', in_progress: 'In progress', review: 'In review', done: 'Done', on_hold: 'On hold' };
const size = (n) => (n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
async function portalClient(token) {
  if (!okToken(token)) return null;
  return db.one('SELECT * FROM clients WHERE portal_token = $1 AND portal_on', [token]);
}
docRoutes.get('/portal/:token', async (req, res) => {
  const c = await portalClient(req.params.token);
  if (!c) return notFoundPage(res);
  const s = await getSettings();
  const [projects, updates, files, quotes, invoices] = await Promise.all([
    db.rows("SELECT * FROM client_projects WHERE client_id = $1 ORDER BY (status = 'done'), updated_at DESC", [c.id]),
    db.rows('SELECT u.* FROM client_updates u JOIN client_projects p ON p.id = u.project_id WHERE p.client_id = $1 ORDER BY u.created_at DESC', [c.id]),
    db.rows('SELECT id, project_id, original_name, size, created_at FROM client_files WHERE client_id = $1 ORDER BY created_at DESC', [c.id]),
    db.rows("SELECT number, title, status, token, items, vat_rate, valid_until FROM quotes WHERE client_id = $1 AND status <> 'draft' ORDER BY id DESC", [c.id]),
    db.rows("SELECT number, title, status, token, items, vat_rate, due_date FROM invoices WHERE client_id = $1 AND status IN ('sent', 'paid') ORDER BY id DESC", [c.id]),
  ]);
  const t = req.params.token;
  const fileRow = (f) => `<tr><td><a href="${t}/files/${f.id}">${esc(f.original_name)}</a></td><td class="r muted">${size(f.size)}</td><td class="r muted">${longDate(f.created_at)}</td></tr>`;
  sendPage(res, layout({
    title: 'Your projects', company: s.company,
    body: `${letterhead(s.company, s.billing, '<h1>Client portal</h1>')}
<p>Hello ${esc(c.name.split(/\s+/)[0])}, here is the latest on your work with us${c.company ? ` for ${esc(c.company)}` : ''}. Keep this link private.</p>
${projects.length ? projects.map((p) => `<h2>${esc(p.title)} <span class="muted">· ${STATUS_LABEL[p.status]}</span></h2>
<div class="bar" role="progressbar" aria-valuenow="${p.progress}" aria-valuemin="0" aria-valuemax="100"><i style="width:${p.progress}%"></i></div>
<p class="muted">${p.progress}% complete${p.start_date ? ` · started ${longDate(p.start_date)}` : ''}${p.due_date ? ` · target ${longDate(p.due_date)}` : ''}</p>
${p.summary ? `<p>${nl2br(p.summary)}</p>` : ''}
${updates.filter((u) => u.project_id === p.id).slice(0, 10).map((u) => `<div class="box" style="margin-top:8px"><div class="muted">${longDate(u.created_at)}${u.by_name ? ` · ${esc(u.by_name)}` : ''}</div>${nl2br(u.text)}</div>`).join('')}
${files.some((f) => f.project_id === p.id) ? `<table>${files.filter((f) => f.project_id === p.id).map(fileRow).join('')}</table>` : ''}`).join('') : '<p class="muted">No projects to show yet.</p>'}
${files.some((f) => !f.project_id) ? `<h2>Files</h2><table>${files.filter((f) => !f.project_id).map(fileRow).join('')}</table>` : ''}
${quotes.length ? `<h2>Quotations</h2><table><tbody>${quotes.map((q) => `<tr><td><a href="${config.siteUrl}/q/${q.token}">${esc(q.number)}</a> ${esc(q.title)}</td><td class="r">${gbp(totals(q.items, q.vat_rate).total)}</td><td class="r muted">${esc(q.status)}</td></tr>`).join('')}</tbody></table>` : ''}
${invoices.length ? `<h2>Invoices</h2><table><tbody>${invoices.map((i) => `<tr><td><a href="${config.siteUrl}/invoice/${i.token}">${esc(i.number)}</a> ${esc(i.title)}</td><td class="r">${gbp(totals(i.items, i.vat_rate).total)}</td><td class="r muted">${i.status === 'paid' ? 'Paid' : `Due ${longDate(i.due_date)}`}</td></tr>`).join('')}</tbody></table>` : ''}
<p class="muted" style="margin-top:28px">Questions? Write to ${esc(s.company.email)}${s.company.phone ? ` or call ${esc(s.company.phone)}` : ''}.</p>`,
  }));
});
docRoutes.get('/portal/:token/files/:id', async (req, res) => {
  const c = await portalClient(req.params.token);
  if (!c) return notFoundPage(res);
  const f = await db.one('SELECT * FROM client_files WHERE id = $1 AND client_id = $2', [Number(req.params.id) || 0, c.id]);
  if (!f) return notFoundPage(res);
  sendClientFile(res, f);
});

/* ---------- offer letters ---------- */
const OFFER_SQL = 'SELECT o.*, a.name AS cand_name, a.email AS cand_email FROM offers o JOIN applications a ON a.id = o.application_id WHERE o.token = $1';
function offerPage(o, s, message = '') {
  const expired = o.status === 'sent' && o.respond_by && day(o.respond_by) < today();
  const row = (k, v) => (v ? `<tr><td class="muted" style="width:38%">${k}</td><td>${v}</td></tr>` : '');
  const banner = o.status === 'accepted' ? `<div class="banner ok">Accepted by ${esc(o.answered_name)} on ${longDate(o.answered_at)}. Welcome to the team!</div>`
    : o.status === 'declined' ? `<div class="banner no">Declined by ${esc(o.answered_name)} on ${longDate(o.answered_at)}.</div>`
    : o.status === 'draft' ? '<div class="banner info">Draft: this offer has not been sent yet.</div>'
    : expired ? `<div class="banner no">This offer was open until ${longDate(o.respond_by)}. Please contact us if you are still interested.</div>` : '';
  return layout({
    title: `Offer of employment: ${o.role}`, company: s.company, print: true,
    body: `${letterhead(s.company, {}, `<div class="muted">${longDate(o.sent_at || o.created_at)}</div>`)}
${message}${banner}
<p>Dear ${esc(o.cand_name)},</p>
<p>Thank you for the time you spent with us during the hiring process. We are delighted to offer you the position of <b>${esc(o.role)}</b> at Smart Stack Developers Ltd, on the terms below.</p>
<table><tbody>
${row('Role', esc(o.role))}${row('Type', esc(o.employment_type))}${row('Start date', longDate(o.start_date))}${row('Salary', esc(o.salary))}
${row('Hours', esc(o.hours))}${row('Location', esc(o.location))}${row('Probation', esc(o.probation))}${row('Benefits', nl2br(o.benefits))}
</tbody></table>
${o.extra ? `<p>${nl2br(o.extra)}</p>` : ''}
<p>A full contract of employment will follow. ${o.respond_by ? `Please let us know your decision by <b>${longDate(o.respond_by)}</b>.` : 'Please let us know your decision.'}</p>
<p>We look forward to working with you.</p><p>Kind regards,<br>${esc(s.company.name)}</p>
${o.status === 'sent' && !expired ? `<form method="post" class="noprint box" style="margin-top:28px"><h2 style="margin-top:0">Your answer</h2>
<label for="n">Your full name</label><input id="n" name="name" required minlength="2" maxlength="100" autocomplete="name">
<div class="actions"><button class="btn" name="answer" value="accept">Accept the offer</button><button class="btn alt" name="answer" value="decline">Decline</button></div></form>` : ''}`,
  });
}
docRoutes.get('/offer/:token', async (req, res) => {
  if (!okToken(req.params.token)) return notFoundPage(res);
  const o = await db.one(OFFER_SQL, [req.params.token]);
  if (!o) return notFoundPage(res);
  sendPage(res, offerPage(o, await getSettings()));
});
docRoutes.post('/offer/:token', form, async (req, res) => {
  if (!okToken(req.params.token)) return notFoundPage(res);
  const s = await getSettings();
  const o = await db.one(OFFER_SQL, [req.params.token]);
  if (!o) return notFoundPage(res);
  if (limited(req)) return sendPage(res, offerPage(o, s, '<div class="banner no">Too many tries. Please wait a few minutes.</div>'), 429);
  const answer = req.body?.answer === 'decline' ? 'declined' : req.body?.answer === 'accept' ? 'accepted' : '';
  const name = String(req.body?.name || '').replace(/\s+/g, ' ').trim().slice(0, 100);
  if (o.status !== 'sent' || !answer || (o.respond_by && day(o.respond_by) < today())) return sendPage(res, offerPage(o, s));
  if (name.length < 2) return sendPage(res, offerPage(o, s, '<div class="banner no">Please type your full name.</div>'), 422);
  const r = await db.one("UPDATE offers SET status = $2, answered_name = $3, answered_at = now(), updated_at = now() WHERE id = $1 AND status = 'sent' RETURNING *", [o.id, answer, name]);
  if (r && answer === 'accepted') await db.query("UPDATE applications SET stage = 'hired', updated_at = now() WHERE id = $1", [o.application_id]).catch(() => {});
  await audit({ ip: req.ip }, 'update', 'application', o.application_id, `${o.cand_name} ${answer} the offer for ${o.role}`);
  notifyTeam(`Offer ${answer}: ${o.cand_name} (${o.role})`, `${o.cand_name} ${answer} the job offer for ${o.role}.`, s.careers.notifyEmail || undefined);
  sendPage(res, offerPage({ ...o, ...(r || {}) }, s));
});

/* ---------- reviews from clients ---------- */
function reviewPage(r, s, message = '', v = {}) {
  const val = (k) => esc(v[k] ?? r[k] ?? '');
  return layout({
    title: 'Share your experience', company: s.company,
    body: `<div class="brand" style="margin-bottom:18px"><img src="${config.siteUrl}/images/brand/logo-mark-160.png" alt=""><b>${esc(s.company.name)}</b></div>
<h1>How was working with us?</h1><p>Thank you for taking a minute. We read every review; with your permission we may show it on our website.</p>${message}
<form method="post" class="box" style="margin-top:16px">
<label for="n">Your name</label><input id="n" name="name" required maxlength="100" value="${esc(v.name ?? r.name ?? r.invited_name)}" autocomplete="name">
<div class="grid"><div><label for="ro">Your role</label><input id="ro" name="role" maxlength="100" value="${val('role')}" placeholder="e.g. Operations Director"></div>
<div><label for="co">Company</label><input id="co" name="company" maxlength="120" value="${val('company')}"></div></div>
<label for="ra">Rating</label><select id="ra" name="rating" required>${[5, 4, 3, 2, 1].map((n) => `<option value="${n}"${String(v.rating ?? 5) === String(n) ? ' selected' : ''}>${'★'.repeat(n)}${'☆'.repeat(5 - n)} (${n} of 5)</option>`).join('')}</select>
<label for="t">Your review</label><textarea id="t" name="text" required minlength="20" maxlength="1500" rows="6" placeholder="What did we build or fix, and how did it go?">${val('text')}</textarea>
<label style="display:flex;gap:8px;font-weight:400"><input type="checkbox" name="consent" value="1" style="width:auto"${v.consent ? ' checked' : ''}> ${esc(s.company.name)} may show this review with my name, role and company on its website. I can ask for it to be removed at any time.</label>
<div class="actions"><button class="btn">Send review</button></div></form>`,
  });
}
docRoutes.get('/review/:token', async (req, res) => {
  if (!okToken(req.params.token)) return notFoundPage(res);
  const r = await db.one('SELECT * FROM reviews WHERE token = $1', [req.params.token]);
  if (!r) return notFoundPage(res);
  const s = await getSettings();
  if (r.status !== 'invited') return sendPage(res, simplePage(s.company, 'Thank you', 'We have your review. Thank you for taking the time.'));
  sendPage(res, reviewPage(r, s));
});
docRoutes.post('/review/:token', form, async (req, res) => {
  if (!okToken(req.params.token)) return notFoundPage(res);
  const r = await db.one('SELECT * FROM reviews WHERE token = $1', [req.params.token]);
  if (!r) return notFoundPage(res);
  const s = await getSettings();
  if (r.status !== 'invited') return sendPage(res, simplePage(s.company, 'Thank you', 'We have your review. Thank you for taking the time.'));
  const v = {
    name: String(req.body?.name || '').replace(/\s+/g, ' ').trim().slice(0, 100), role: String(req.body?.role || '').replace(/\s+/g, ' ').trim().slice(0, 100),
    company: String(req.body?.company || '').replace(/\s+/g, ' ').trim().slice(0, 120), rating: Number(req.body?.rating),
    text: String(req.body?.text || '').replace(/\r\n/g, '\n').trim().slice(0, 1500), consent: req.body?.consent === '1',
  };
  if (limited(req)) return sendPage(res, reviewPage(r, s, '<div class="banner no">Too many tries. Please wait a few minutes.</div>', v), 429);
  if (v.name.length < 2 || !(v.rating >= 1 && v.rating <= 5) || v.text.length < 20) {
    return sendPage(res, reviewPage(r, s, '<div class="banner no">Please add your name, a rating and at least a couple of sentences.</div>', v), 422);
  }
  await db.query("UPDATE reviews SET name = $2, role = $3, company = $4, rating = $5, text = $6, consent = $7, status = 'pending', submitted_at = now(), updated_at = now() WHERE id = $1",
    [r.id, v.name, v.role, v.company, v.rating, v.text, v.consent]);
  await audit({ ip: req.ip }, 'update', 'review', r.id, `${v.name} sent a ${v.rating}-star review`);
  notifyTeam(`New ${v.rating}-star review from ${v.name}`, `${v.name}${v.company ? ` (${v.company})` : ''} sent a review. Approve it in the admin before it shows on the website.`);
  sendPage(res, simplePage(s.company, 'Thank you!', `We have your review.${v.consent ? ' Once approved it may appear on our website.' : ' We will keep it private, as you asked.'}`));
});

/* ---------- a booked strategy call ---------- */
function bookingPage(b, s, message = '') {
  const future = new Date(b.starts_at) > new Date();
  const text = b.status === 'cancelled' ? 'This call has been cancelled. You are welcome to book another time on our website.'
    : `Your call with ${esc(s.company.name)} is on <b>${esc(dateTime(b.starts_at))}</b> (UK time), for ${b.minutes} minutes.${s.booking.meetingLink ? `<br>Join here: <a href="${esc(s.booking.meetingLink)}">${esc(s.booking.meetingLink)}</a>` : ' We will email you the meeting link.'}`;
  return simplePage(s.company, b.status === 'cancelled' ? 'Call cancelled' : 'Your strategy call', `${message}${text}`,
    `${b.status === 'confirmed' && future ? '<form method="post" class="actions"><button class="btn alt" name="cancel" value="1">Cancel this call</button></form>' : ''}<p class="actions"><a class="btn" href="${config.siteUrl}/book">${b.status === 'cancelled' ? 'Book a new time' : 'Back to the website'}</a></p>`);
}
docRoutes.get('/b/:token', async (req, res) => {
  if (!okToken(req.params.token)) return notFoundPage(res);
  const b = await db.one('SELECT * FROM bookings WHERE token = $1', [req.params.token]);
  if (!b) return notFoundPage(res);
  sendPage(res, bookingPage(b, await getSettings()));
});
docRoutes.post('/b/:token', form, async (req, res) => {
  if (!okToken(req.params.token)) return notFoundPage(res);
  const s = await getSettings();
  const b = await db.one("UPDATE bookings SET status = 'cancelled', cancelled_at = now() WHERE token = $1 AND status = 'confirmed' AND starts_at > now() RETURNING *", [req.params.token])
    || await db.one('SELECT * FROM bookings WHERE token = $1', [req.params.token]);
  if (!b) return notFoundPage(res);
  if (b.status === 'cancelled' && b.cancelled_at && Date.now() - new Date(b.cancelled_at) < 5000) {
    await audit({ ip: req.ip }, 'update', 'booking', b.id, `${b.name} cancelled their call on ${dateTime(b.starts_at)}`);
    notifyTeam(`Call cancelled: ${b.name}`, `${b.name} (${b.email}) cancelled the strategy call on ${dateTime(b.starts_at)}.`, s.booking.notifyEmail || undefined);
  }
  sendPage(res, bookingPage(b, s));
});
