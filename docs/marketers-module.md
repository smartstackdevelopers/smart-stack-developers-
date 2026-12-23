# Commission-based marketers (partner programme)

An additional module of the Smart Stack Developers website and admin. It does not replace or
redesign any existing part. Stack as the rest of the project: React 19 + Tailwind 4 (site,
admin, marketer portal), Node 22 + Express 5 + PostgreSQL (API), Vercel + the company VPS.

## 1. What existed before (inspected)

- Staff accounts (`users`) with roles and an HttpOnly session cookie (`ss_admin`), CSRF guard
  (custom header + allowed origins), lockout after wrong passwords, audit log (`audit_log`).
- CRM: `enquiries` (website forms), pipeline, `clients`, `client_projects`, `quotes`, `invoices`.
- Visit capture on the site (utm tags, client referral codes) feeding lead sources.
- Email (`sendMail`, Resend/SMTP from Settings), settings store (`settings` JSON groups).
- Nothing for outside marketers: no marketer accounts, leads, commissions or payouts.

## 2. Design decisions

- **Marketers are not staff.** They get their own table (`marketers`), their own sign-in
  (`/api/v1/partner/...`, cookie `ss_partner`, header `x-requested-with: ss-partner`) and their own
  portal at `/partner`. A marketer session can never open admin routes, and every marketer query
  is filtered by the signed-in marketer's id on the server.
- **Leads, projects and commissions are their own tables**, linked to the existing `clients`
  table when a lead is converted (reused, not copied). The existing enquiries pipeline is untouched.
  A visitor who arrives through a marketer's referral link (`?mk=CODE`) and sends the website
  contact form becomes a lead owned by that marketer, as well as a normal enquiry.
- **Commission only on verified money received.** Admin records each client payment on a project
  and verifies it; verification creates exactly one commission line for that payment
  (unique per payment), proportional to the amount: percentage × amount, or fixed × amount /
  contract value. Total commission per project never exceeds the full commission. Refunds create a
  negative line. Unpaid invoices create nothing.
- **Commission flow:** pending (awaiting approval) → approved (can be paid) → paid (inside a paid
  payout). Cancel needs a reason; adjustments are separate signed lines with a reason. All logged.
- **Rates** (first match wins): special campaign rate of the service while it runs → marketer's own
  rate → service rate → default rate. The rate is copied onto the project when it is created, so
  later changes do not rewrite past deals.
- **Payouts:** the marketer requests all approved, unpaid commission in one currency, at or above
  the minimum. Admin approves or rejects, then marks paid with date, method, reference and a proof
  file. Only payment method names and non-secret details (for example a Wise email) are kept;
  never passwords or card numbers.
- **Roles:** marketer leads, applications, services, resources and tickets: Super Admin, Admin and
  Sales. Projects' money, payments, commissions, payouts, fraud log and programme settings: Super
  Admin and Admin only.

## 3. Database (migration `server/migrations/008_marketers.sql`)

New tables only; no existing table is changed. The migration runs by itself when the API starts.

| Table | Holds |
| --- | --- |
| `partner_services` | The 12 services, each with its commission rule (percent / fixed), optional campaign rate and dates |
| `marketers` | Applications and accounts: profile, application no. `MKA-YYYY-NNNN`, marketer ID `MK1001…`, status, own rate, password hash, lockout counters |
| `partner_leads` | Leads `LD-YYYY-NNNN`: client details, service, 10 statuses, owner, salesperson, follow-up, meeting, duplicate flag |
| `partner_lead_events` | Lead history: status changes, notes (internal or shared), assignment, meetings |
| `partner_projects` | Projects `PRJ-YYYY-NNNN` from won leads: value, currency, rate snapshot, status, progress |
| `partner_payments` | Client payments and refunds per project; verified by an admin |
| `partner_commissions` | One line per verified payment, plus adjustments; pending → approved → paid / cancelled |
| `partner_payouts` | Payout requests `PO-YYYY-NNNN`: approve / reject / paid with reference and proof |
| `partner_files` | Files on leads, projects, payouts and resources (stored in `UPLOAD_DIR/partner-files`) |
| `partner_resources` | Marketing materials |
| `partner_tickets`, `partner_ticket_messages` | Support tickets |
| `partner_notifications` | Notifications inside the marketer dashboard |
| `partner_activity` | Security and fraud log (duplicates, self-referral, repeated applications, lockouts) |

Settings group `partners` (admin → Marketers → Programme settings): taking applications, lead
protection days, default rate, minimum payout, payout methods, notification email, reminder
switches and the programme terms.

## 4. Installation

Nothing extra to install: no new packages, no paid services.

1. Back up the database (see section 8).
2. Deploy the API (`server/`): the migration 008 runs when it starts.
3. Deploy the website (Vercel). `vercel.json` already sends `/partner/*` to the app, with
   `noindex` and no caching.
4. In the admin: **Marketers → Programme settings**: check the default rate, minimum payout,
   payout methods, the notification email and the programme terms. **Marketers → Services**:
   check each service's commission rule.
5. Share `https://<site>/partners` with people who want to join.

Emails (application received, approved, payout paid, staff daily digest, meeting reminders) go
through the email account set in Settings → Email sending. Until that account works, everything
still shows inside the dashboards; only the emails are not delivered.

## 5. Features

**Public site**
- `/partners`: programme page with steps, services, terms and the application form (all
  requested fields, honeypot, rate limit, terms acceptance). Success shows the application number.
- Footer link "Partner Programme". `?mk=CODE` on any page: the contact form enquiry also becomes
  that marketer's lead (own enquiries ignored).

**Marketer portal `/partner`** (own sign-in, forgot / reset password)
- Pending or info-requested applicants see and can edit their application; only approved marketers
  get the dashboard.
- Dashboard widgets (leads by stage, projects, commission totals), marketer ID, referral link
  with copy button, latest leads and notifications.
- My leads (register, search, filter by status, detail with timeline, notes, files), My clients,
  Projects (read only, progress), Commission statement (+ CSV), Payouts (request, history, proof
  download), Marketing materials, Support tickets, Notifications, My profile (details, rates,
  password).
- A marketer only ever sees their own data (checked on the server for every request).

**Admin → Marketers** (14 menu items)
- Dashboard (KPIs, money per currency, 12-month chart, to-do list), Applications (approve /
  reject with reason / request information), All marketers (suspend, reactivate, own rate,
  notes, CSV).
- Marketer leads: filters (status, open, duplicates, follow-ups due, marketer, salesperson),
  assignment, follow-up date, client meeting (marketer told and reminded), status changes with
  reason for rejected / lost, internal or shared notes, files, change owner, keep despite
  duplicate, add to Clients, start project, CSV.
- Services & commission rules (percent or fixed, campaign rate with dates).
- Projects: contract value, rate snapshot, status, progress note, contract file, client payments
  and refunds, verify payment (creates commission), value and rate locked after the first
  verified payment.
- Commission: pending / approved / paid / cancelled, bulk approve, cancel with reason, signed
  adjustment with reason, CSV.
- Payouts: approve, reject (releases the commission), mark paid (date, method, reference),
  proof upload.
- Reports: filters (dates, marketer, country, service, lead / project / commission status, group
  by month / quarter / year), totals and tables by marketer, country, service and period; export
  CSV (opens in Excel) and print / save as PDF.
- Marketing materials, Support tickets, Follow-up automation (what the daily reminder will
  contain; "send now"), Fraud and audit log, Programme settings.

**Security**
- Passwords hashed (bcrypt as for staff), lockout after wrong passwords, sessions ended on
  suspension or rejection, CSRF guard (custom header + allowed origins), input validation on every
  field, rate limits on application / login / lead registration, file type and size checks,
  duplicate lead detection (email, phone, company, website, existing clients and enquiries, within
  the protection window), self-referral check, every staff action written to the audit log.
- No banking passwords, card numbers or payment account credentials are asked for or stored.

## 6. Test report

Automated (`cd server; npm test`, in-memory PostgreSQL):
- `test/partners.test.js`: 14 tests, all passing: registration; review / info request / approval /
  rejection and login gating; marketer and staff sessions never cross; duplicates, self-referral and
  privacy between marketers; sales assignment, follow-up, meeting, notes, history, conversion;
  project creation rules; commission per instalment (1,000 + 1,000 on 2,000 at 10% = 100 + 100;
  verifying twice refused; overpayment gives 0); approval, payout, paid, CSV; refunds (−100 line)
  and adjustments; fixed, marketer and campaign rates; referral-link lead; tickets, resources,
  notifications; reports (commission in every breakdown) and reminders; suspension and lockout.
- Whole suite: 67 of 67 passing (the 53 existing tests still pass).
- `npm run build`: OK, 52 pages pre-rendered.

Manual, in a browser against a local API (test data only):
1. Application on `/partners` → "Application received … MKA-2026-0001".
2. Sign-in before approval → "Under review" screen.
3. Admin → Applications → Approve → marketer ID MK1001, referral link shown.
4. Marketer dashboard → Register a lead (Website Development, shows "10%") → LD-2026-0001.
5. Admin → lead: salesperson, follow-up, meeting (shown in UK time), status up to Won.
6. Start project 2,000 GBP → PRJ-2026-0001, rate fixed at 10%.
7. Record 1,000 payment, verify → commission 100 GBP pending; value and rate locked.
8. Commission → Approve.
9. Marketer → Payouts → Request (Wise) → PO-2026-0001.
10. Admin → Payouts → Approve → Mark as paid with reference → marketer sees Paid.
11. Reports: totals and all four tables correct; CSV for each table; Fraud log, Resources,
    Automation, Settings, Dashboard pages load. Marketer dashboard checked at phone width.

Found and fixed during the manual test: a converted lead was flagged as a duplicate of the client
it had itself become; country and service report tables had no commission figures; the progress
field showed a character counter.

Not tested: real email delivery (the company email account is not working yet), and the live
server after deployment beyond the checks listed in the delivery notes.

## 7. Files

New: `server/migrations/008_marketers.sql`, `server/src/partners.js`,
`server/src/routes/partner.js`, `server/src/routes/partnersAdmin.js`,
`server/test/partners.test.js`, `src/pages/Partners.jsx`, `src/partner/PartnerApp.jsx`,
`src/partner/pages.jsx`, `src/partner/labels.js`, `src/admin/pages/Marketers.jsx`,
`src/admin/pages/MarketersMore.jsx`, `docs/marketers-module.md`.

Changed (small additions only): `server/src/app.js` (route), `server/src/routes/admin.js` (route),
`server/src/index.js` (reminder timer), `server/src/leads.js` (`mk` source),
`server/src/routes/public.js` (referral lead), `server/src/routes/settings.js` (`partners` group),
`server/src/roles.js` + `src/admin/roles.js` (two sections), `src/App.jsx` (routes),
`src/admin/AdminApp.jsx` (menu, routes, print styles), `src/admin/api.js` (portal base),
`src/seo.js`, `scripts/prerender.mjs`, `src/components/Footer.jsx`, `src/data/visit.js`,
`api/contact.js`, `vercel.json`.

## 8. Backups and rollback

Before migration 008 the live database was dumped on the VPS:
`/root/backups/smartstack-db-before-marketers.dump` (plus the nightly
`/root/backups/daily/smartstack-db-YYYY-MM-DD.dump`).

Rollback:
1. Code: `git revert <commit>` in `D:\smartstack-react`, then redeploy the API and Vercel as usual.
   The previous API folder is also kept on the VPS as `/var/www/smartstack/server.old` until the
   next deploy.
2. Data (only if needed; this loses anything entered after the backup):
   `pg_restore --clean --if-exists -d smartstack /root/backups/smartstack-db-before-marketers.dump`
   as the postgres user, then `pm2 restart smartstack-api`.
   Removing only the new tables is also safe, as nothing else references them:
   drop the `partner_*` tables and `marketers`, and delete the `008_marketers.sql` row from
   `schema_migrations`.
