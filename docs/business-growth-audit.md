# Smart Stack Developers: Business Growth audit and change report

Date: 23 December 2026. Scope: the 15 modules in the Business Growth brief, checked against
the code in this repository (React site + admin in `src/`, Node/Express + PostgreSQL API in
`server/`), the live database schema (`server/migrations/001` to `006`) and the live admin.

The project does not use PHP/MySQL. It keeps its own stack (React 19, Tailwind 4, Node 22,
Express 5, PostgreSQL), as the brief asks ("or the existing project technology").

## 1. Audit (before any change)

| # | Module | Status | What exists | What was missing |
|---|---|---|---|---|
| 1 | Email Marketing | WORKING | Contacts (import, tags, statuses), templates, campaigns with up to 3 follow-ups, slow sending with daily limit, UK working hours, spam check, click counting, one-click unsubscribe, test sends | Contacts could not be exported to CSV |
| 2 | CRM & Lead Management | WORKING | Enquiries (status, notes, owner, follow-up date, value, CSV export), pipeline board, lead source per enquiry, calculator estimates, enquiry → client | Nothing blocking |
| 3 | WhatsApp Business | WORKING | Opt-in list with consent notes, templates, Send (wa.me) with log, STOP handling, chat button on the site, call reminders | Nothing free left (see limits) |
| 4 | Social Media Management | INCOMPLETE | Share kit on blog posts only (share picture, LinkedIn draft, share links) | No planner for regular social posts, no record of what was posted |
| 5 | SEO Management | INCOMPLETE | SEO checker (crawls the sitemap), per-post SEO helper, structured data, sitemap, robots | No way to verify the site in Google Search Console or Bing Webmaster Tools |
| 6 | Google Analytics Dashboard | MISSING | Own cookieless analytics (see 15) | No GA4 at all, and no cookie consent to allow it |
| 7 | Customer Database | INCOMPLETE | Clients with projects, files, quotes, invoices, portal, referral links | Clients could not be exported to CSV |
| 8 | Campaign Management | INCOMPLETE | Email campaigns; leads counted per `utm_campaign` | No tool to build and keep tagged campaign links, no per-link results |
| 9 | Follow-up Automation | INCOMPLETE | Email follow-ups, welcome series, call reminders, follow-up dates on deals | The team was never reminded about follow-ups that are due or new enquiries nobody answered |
| 10 | Business Growth Reports | INCOMPLETE | Dashboard KPIs (30 days), lead sources, analytics | No month-by-month report of traffic, leads, deals, revenue and marketing, no CSV |
| 11 | Contact Form Management | INCOMPLETE | Enquiries saved and emailed to the team, spam honeypot, rate limits | The person who wrote got no confirmation email |
| 12 | Newsletter Subscription | WORKING | Footer sign-up, double opt-in, welcome series, unsubscribe, daily cap on confirm emails | — |
| 13 | Client Feedback | WORKING | Review invites, consent, approval before showing on the site | — |
| 14 | Proposal Management | WORKING | Quotations Q-YYYY-NNN with online accept/decline, print to PDF, quote → invoice | — |
| 15 | Website Traffic Monitoring | INCOMPLETE | Cookieless page views, visitors, pages, referrers, devices, button presses | No check that the site and API are up, no alert when they go down |

## 2. Plan (missing and incomplete parts only)

1. **Social media planner** (4): posts per platform with date, text (character limits per platform), tagged link, picture; "Copy" and "Open to post" (share page of the platform); mark as posted with the post's address; month view and counts.
2. **Search Console and Bing verification** (5): codes typed in Settings; the site answers Google's HTML-file check and Bing's `BingSiteAuth.xml` straight away, with no rebuild.
3. **GA4 with consent** (6): GA4 Measurement ID in Settings (off until typed). The site then asks visitors once (Accept / Reject); GA4 loads only after Accept, never with Do Not Track or Global Privacy Control. The Cookie policy shows a GA4 section while it is on. A "Cookie settings" link in the footer changes the choice.
4. **CSV exports** (1, 7): contacts and clients.
5. **Campaign links** (8): build tagged links (source, medium, campaign, content), keep them, copy them, and see visits are counted by GA4/own analytics while leads and won deals per campaign come from the enquiries.
6. **Daily team digest** (9): one email each working morning (time and recipient in Settings) with follow-ups due or overdue, enquiries still "new" after a day, today's calls, overdue invoices and new WhatsApp opt-ins. Nothing is sent when there is nothing to do.
7. **Growth reports** (10): 12 months, month by month: visits, enquiries, won deals and value, conversion, invoiced and paid, new clients, newsletter sign-ups, emails sent and clicked; leads by channel; CSV download and print.
8. **Contact form confirmation** (11): an email to the person who wrote, text editable in Settings, can be switched off.
9. **Uptime monitor** (15): every 5 minutes the server checks the website and the API through the public address; a 30-day uptime figure, response times, incidents, and an email when something is down twice in a row and when it is back.

## 3. Limits (stated plainly)

- **Auto-posting to social networks** is not built. LinkedIn and Meta need an approved developer app for posting through their APIs, and the X API is paid. The planner prepares and records posts; a person posts them.
- **GA4 inside the admin**: reading GA4 numbers into the admin needs a Google Cloud project and a service-account key (free, but an account and keys only the owner can create). Not built; the admin links to GA4. The own cookieless analytics stays as the in-admin dashboard.
- **Google Trends** has no official free API; it is used in the browser.
- **WhatsApp Business Platform (API)**: needs Meta's approval and is paid per business-started conversation. Not used; WhatsApp stays manual.
- **Email delivery** depends on the sending domain being verified at Resend (owner's DNS task, outstanding).

## 4. What changed (only new or incomplete parts)

| Module | Change | Where |
|---|---|---|
| 1 Email Marketing | Contacts → Export CSV | `server/src/routes/suite.js`, `src/admin/pages/Contacts.jsx` |
| 4 Social Media | Marketing → Social posts: planner per month, per-network length limits, tagged link, Copy / Open network / Mark posted, post address | `suite.js`, `src/admin/pages/GrowthSuite.jsx`, table `social_posts` |
| 5 SEO | Settings → Google Analytics and Search Console: Google HTML-file and Bing XML verification served at `/google….html` and `/BingSiteAuth.xml` | `suite.js`, `vercel.json` |
| 6 Google Analytics | GA4 Measurement ID in Settings; consent question on the site (Accept / Reject, Do Not Track and GPC respected), "Cookie settings" in the footer, Cookie and Privacy policy sections shown only while GA4 is on | `src/components/Consent.jsx`, `Footer.jsx`, `LegalPage.jsx`, `legal.js` |
| 7 Customer Database | Clients → Export CSV (with paid total) | `suite.js`, `Clients.jsx` |
| 8 Campaign Management | Marketing → Campaign links: build, keep and copy tagged links; leads, won deals and value per campaign | `suite.js`, `GrowthSuite.jsx`, table `campaign_links` |
| 9 Follow-up Automation | Morning digest for the team (working days, hour set in Settings, preview and send-now buttons) | `server/src/automation.js`, `Settings.jsx`, table `job_runs` |
| 10 Growth Reports | Marketing → Growth reports: 3–24 months, KPIs, charts, channels, month table, CSV, print | `suite.js`, `GrowthSuite.jsx` |
| 11 Contact Form | Thank-you email to the sender (text editable, can be switched off; only a plain first name is put in it) | `automation.js`, `routes/public.js` |
| 15 Traffic Monitoring | Uptime checks every 5 minutes, 30-day uptime, response time, failed checks, down/back emails | `automation.js`, `GrowthSuite.jsx`, tables `uptime_checks`, `uptime_state` |
| (all) | Admin date fix: plain calendar days no longer show a day early in time zones behind the UK | `src/admin/ui.jsx` |

Database: one new migration, `server/migrations/007_growth_suite.sql` (new tables only; no existing table changed).
Settings: two new groups, `tracking` and `automation`, with defaults; nothing existing renamed.

## 5. Tests

- Server: 53 automated tests, all passing (45 existing + 8 new in `server/test/suite.test.js`: settings checks, verification files, thank-you email and its spam guard, CSV exports and roles, social planner, campaign links and lead counts, growth report numbers, digest timing, uptime alerts).
- Website build: 51 pages pre-rendered.
- Browser (local): Settings groups, consent question (Reject, then Cookie settings re-opens it; GA4 not loaded before Accept), Cookie Policy GA4 section, Social posts, Campaign links, Growth reports and Uptime, Export CSV buttons.
- Live: see the release notes in the final report.

## 6. Backups

- Code: every change is a git commit on `main` (GitHub `smartstack` repository).
- Database: the VPS backup script (`/var/www/smartstack/deploy/backup.sh`) is run by hand before the database change, on top of the nightly backup (03:45, 14 days kept).
