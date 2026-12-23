-- Commission-based marketers (partner programme): applications and accounts, services and
-- commission rules, leads with history, projects, verified client payments, commission lines,
-- payouts, marketing resources, support tickets, notifications and a fraud / activity log.
-- New tables only; the existing CRM is linked through clients(id).

CREATE TABLE partner_services (
  id            SERIAL PRIMARY KEY,
  name          TEXT NOT NULL UNIQUE,
  description   TEXT NOT NULL DEFAULT '',
  active        BOOLEAN NOT NULL DEFAULT TRUE,
  rate_type     TEXT CHECK (rate_type IN ('percent', 'fixed')),          -- NULL = programme default
  rate          NUMERIC(12,2),
  campaign_name TEXT NOT NULL DEFAULT '',
  campaign_type TEXT CHECK (campaign_type IN ('percent', 'fixed')),
  campaign_rate NUMERIC(12,2),
  campaign_from DATE,
  campaign_until DATE,
  sort          INTEGER NOT NULL DEFAULT 0,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
INSERT INTO partner_services (name, description, sort) VALUES
  ('Website Development', 'Business websites, landing pages and content-managed sites.', 1),
  ('Web Application Development', 'Portals, dashboards and SaaS products that run in the browser.', 2),
  ('Mobile Application Development', 'iPhone and Android apps.', 3),
  ('Custom Software Development', 'Software built around how a business works.', 4),
  ('ERP Development', 'Systems for stock, orders, finance and operations.', 5),
  ('CRM Development', 'Customer and sales management systems.', 6),
  ('E-commerce Development', 'Online shops and marketplaces.', 7),
  ('UI/UX Design', 'Product design, prototypes and design systems.', 8),
  ('AI Solutions', 'AI assistants, document processing and AI features in products.', 9),
  ('Automation Solutions', 'Workflow automation and integrations that save staff time.', 10),
  ('API Development', 'APIs and integrations between systems.', 11),
  ('Digital Marketing', 'SEO, content and campaigns.', 12);

CREATE TABLE marketers (
  id               SERIAL PRIMARY KEY,
  app_no           TEXT NOT NULL UNIQUE,                 -- MKA-2026-0001
  code             TEXT UNIQUE,                          -- marketer ID and referral code, given on approval
  status           TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'info_requested', 'approved', 'rejected', 'suspended')),
  name             TEXT NOT NULL,
  email            TEXT NOT NULL UNIQUE,
  phone            TEXT NOT NULL DEFAULT '',
  whatsapp         TEXT NOT NULL DEFAULT '',
  country          TEXT NOT NULL DEFAULT '',
  city             TEXT NOT NULL DEFAULT '',
  address          TEXT NOT NULL DEFAULT '',
  experience       TEXT NOT NULL DEFAULT '',
  skills           JSONB NOT NULL DEFAULT '[]',
  social           JSONB NOT NULL DEFAULT '[]',
  portfolio        TEXT NOT NULL DEFAULT '',
  sales_experience TEXT NOT NULL DEFAULT '',
  channels         JSONB NOT NULL DEFAULT '[]',
  intro            TEXT NOT NULL DEFAULT '',
  password_hash    TEXT NOT NULL,
  token_version    INTEGER NOT NULL DEFAULT 1,
  terms_at         TIMESTAMPTZ NOT NULL,
  review_note      TEXT NOT NULL DEFAULT '',            -- shown to the applicant (reason / what to add)
  admin_notes      TEXT NOT NULL DEFAULT '',            -- never shown to the marketer
  reviewed_by      INTEGER REFERENCES users(id) ON DELETE SET NULL,
  reviewed_at      TIMESTAMPTZ,
  rate_type        TEXT CHECK (rate_type IN ('percent', 'fixed')),   -- own rate, overrides the service rate
  rate             NUMERIC(12,2),
  payout_method    TEXT NOT NULL DEFAULT '',
  payout_details   TEXT NOT NULL DEFAULT '',            -- e.g. "Wise: name@example.com"; no passwords or card numbers
  reset_hash       TEXT,                                -- password reset: hash of the emailed token
  reset_expires    TIMESTAMPTZ,
  failed_logins    INTEGER NOT NULL DEFAULT 0,
  locked_until     TIMESTAMPTZ,
  last_login_at    TIMESTAMPTZ,
  signup_ip        TEXT,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX marketers_status ON marketers (status);

CREATE TABLE partner_leads (
  id             SERIAL PRIMARY KEY,
  lead_no        TEXT NOT NULL UNIQUE,                   -- LD-2026-0001
  marketer_id    INTEGER REFERENCES marketers(id) ON DELETE RESTRICT,
  client_name    TEXT NOT NULL,
  company        TEXT NOT NULL DEFAULT '',
  email          TEXT NOT NULL DEFAULT '',
  phone          TEXT NOT NULL DEFAULT '',
  whatsapp       TEXT NOT NULL DEFAULT '',
  country        TEXT NOT NULL DEFAULT '',
  service_id     INTEGER REFERENCES partner_services(id) ON DELETE SET NULL,
  budget         TEXT NOT NULL DEFAULT '',
  description    TEXT NOT NULL DEFAULT '',
  website        TEXT NOT NULL DEFAULT '',
  source         TEXT NOT NULL DEFAULT '',
  expected_close DATE,
  notes          TEXT NOT NULL DEFAULT '',
  status         TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'under_review', 'contacted', 'qualified', 'meeting', 'proposal', 'negotiation', 'won', 'lost', 'rejected')),
  assigned_to    INTEGER REFERENCES users(id) ON DELETE SET NULL,
  follow_up_on   DATE,
  meeting_at     TIMESTAMPTZ,
  duplicate_of   INTEGER REFERENCES partner_leads(id) ON DELETE SET NULL,
  duplicate_note TEXT NOT NULL DEFAULT '',
  client_id      INTEGER REFERENCES clients(id) ON DELETE SET NULL,
  enquiry_id     INTEGER REFERENCES enquiries(id) ON DELETE SET NULL,
  -- normalised keys for duplicate checks
  email_key      TEXT NOT NULL DEFAULT '',
  phone_key      TEXT NOT NULL DEFAULT '',
  domain_key     TEXT NOT NULL DEFAULT '',
  company_key    TEXT NOT NULL DEFAULT '',
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX partner_leads_marketer ON partner_leads (marketer_id, created_at DESC);
CREATE INDEX partner_leads_status ON partner_leads (status);
CREATE INDEX partner_leads_email_key ON partner_leads (email_key) WHERE email_key <> '';
CREATE INDEX partner_leads_phone_key ON partner_leads (phone_key) WHERE phone_key <> '';
CREATE INDEX partner_leads_domain_key ON partner_leads (domain_key) WHERE domain_key <> '';
CREATE INDEX partner_leads_company_key ON partner_leads (company_key) WHERE company_key <> '';

-- timeline: status changes, notes, assignment, follow-ups (internal = staff only)
CREATE TABLE partner_lead_events (
  id          BIGSERIAL PRIMARY KEY,
  lead_id     INTEGER NOT NULL REFERENCES partner_leads(id) ON DELETE CASCADE,
  kind        TEXT NOT NULL,
  from_status TEXT,
  to_status   TEXT,
  body        TEXT NOT NULL DEFAULT '',
  internal    BOOLEAN NOT NULL DEFAULT FALSE,
  user_id     INTEGER REFERENCES users(id) ON DELETE SET NULL,
  marketer_id INTEGER REFERENCES marketers(id) ON DELETE SET NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX partner_lead_events_lead ON partner_lead_events (lead_id, created_at);

CREATE TABLE partner_projects (
  id             SERIAL PRIMARY KEY,
  project_no     TEXT NOT NULL UNIQUE,                   -- PRJ-2026-0001
  lead_id        INTEGER UNIQUE REFERENCES partner_leads(id) ON DELETE RESTRICT,
  client_id      INTEGER NOT NULL REFERENCES clients(id) ON DELETE RESTRICT,
  marketer_id    INTEGER NOT NULL REFERENCES marketers(id) ON DELETE RESTRICT,
  salesperson_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  service_id     INTEGER REFERENCES partner_services(id) ON DELETE SET NULL,
  title          TEXT NOT NULL,
  contract_value NUMERIC(12,2) NOT NULL CHECK (contract_value > 0),
  currency       TEXT NOT NULL DEFAULT 'GBP' CHECK (currency IN ('GBP', 'USD', 'EUR')),
  rate_type      TEXT NOT NULL CHECK (rate_type IN ('percent', 'fixed')),
  rate           NUMERIC(12,2) NOT NULL CHECK (rate >= 0),
  rate_source    TEXT NOT NULL DEFAULT '',
  start_date     DATE,
  due_date       DATE,
  status         TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'in_progress', 'on_hold', 'completed', 'cancelled')),
  progress       INTEGER NOT NULL DEFAULT 0 CHECK (progress BETWEEN 0 AND 100),
  progress_note  TEXT NOT NULL DEFAULT '',               -- shown to the marketer
  internal_notes TEXT NOT NULL DEFAULT '',
  created_by     INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX partner_projects_marketer ON partner_projects (marketer_id);

-- money received from the client (negative = refund). Commission only after verification.
CREATE TABLE partner_payments (
  id          SERIAL PRIMARY KEY,
  project_id  INTEGER NOT NULL REFERENCES partner_projects(id) ON DELETE RESTRICT,
  amount      NUMERIC(12,2) NOT NULL CHECK (amount <> 0),
  received_on DATE NOT NULL,
  method      TEXT NOT NULL DEFAULT '',
  reference   TEXT NOT NULL DEFAULT '',
  note        TEXT NOT NULL DEFAULT '',
  verified    BOOLEAN NOT NULL DEFAULT FALSE,
  verified_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  verified_at TIMESTAMPTZ,
  created_by  INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX partner_payments_project ON partner_payments (project_id);

CREATE TABLE partner_payouts (
  id             SERIAL PRIMARY KEY,
  payout_no      TEXT NOT NULL UNIQUE,                   -- PO-2026-0001
  marketer_id    INTEGER NOT NULL REFERENCES marketers(id) ON DELETE RESTRICT,
  currency       TEXT NOT NULL,
  amount         NUMERIC(12,2) NOT NULL CHECK (amount > 0),
  status         TEXT NOT NULL DEFAULT 'requested' CHECK (status IN ('requested', 'approved', 'rejected', 'paid')),
  method         TEXT NOT NULL DEFAULT '',
  method_details TEXT NOT NULL DEFAULT '',
  note           TEXT NOT NULL DEFAULT '',
  decided_by     INTEGER REFERENCES users(id) ON DELETE SET NULL,
  decided_at     TIMESTAMPTZ,
  reject_reason  TEXT NOT NULL DEFAULT '',
  paid_on        DATE,
  paid_method    TEXT NOT NULL DEFAULT '',
  reference      TEXT NOT NULL DEFAULT '',
  proof_file     INTEGER,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX partner_payouts_marketer ON partner_payouts (marketer_id, created_at DESC);
-- one open request per marketer and currency
CREATE UNIQUE INDEX partner_payouts_one_open ON partner_payouts (marketer_id, currency) WHERE status IN ('requested', 'approved');

CREATE TABLE partner_commissions (
  id             SERIAL PRIMARY KEY,
  marketer_id    INTEGER NOT NULL REFERENCES marketers(id) ON DELETE RESTRICT,
  project_id     INTEGER REFERENCES partner_projects(id) ON DELETE RESTRICT,
  payment_id     INTEGER UNIQUE REFERENCES partner_payments(id) ON DELETE RESTRICT,   -- one line per verified payment
  kind           TEXT NOT NULL CHECK (kind IN ('payment', 'refund', 'adjustment')),
  amount         NUMERIC(12,2) NOT NULL,
  currency       TEXT NOT NULL,
  base_amount    NUMERIC(12,2),
  rate_type      TEXT,
  rate           NUMERIC(12,2),
  status         TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'cancelled', 'paid')),
  payout_id      INTEGER REFERENCES partner_payouts(id) ON DELETE SET NULL,
  note           TEXT NOT NULL DEFAULT '',
  cancel_reason  TEXT NOT NULL DEFAULT '',
  approved_by    INTEGER REFERENCES users(id) ON DELETE SET NULL,
  approved_at    TIMESTAMPTZ,
  created_by     INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX partner_commissions_marketer ON partner_commissions (marketer_id, status);

-- files: lead attachments, contracts, payout proofs, marketing resources (never public)
CREATE TABLE partner_files (
  id          SERIAL PRIMARY KEY,
  owner_kind  TEXT NOT NULL CHECK (owner_kind IN ('lead', 'project', 'payout', 'resource')),
  owner_id    INTEGER NOT NULL,
  file        TEXT NOT NULL,
  name        TEXT NOT NULL,
  mime        TEXT NOT NULL,
  size        INTEGER NOT NULL,
  user_id     INTEGER REFERENCES users(id) ON DELETE SET NULL,
  marketer_id INTEGER REFERENCES marketers(id) ON DELETE SET NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX partner_files_owner ON partner_files (owner_kind, owner_id);

CREATE TABLE partner_resources (
  id          SERIAL PRIMARY KEY,
  category    TEXT NOT NULL,
  title       TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  body        TEXT NOT NULL DEFAULT '',     -- ready-to-copy text (email / WhatsApp templates, FAQ)
  link        TEXT NOT NULL DEFAULT '',
  active      BOOLEAN NOT NULL DEFAULT TRUE,
  sort        INTEGER NOT NULL DEFAULT 0,
  created_by  INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE partner_tickets (
  id          SERIAL PRIMARY KEY,
  ticket_no   TEXT NOT NULL UNIQUE,           -- TK-2026-0001
  marketer_id INTEGER NOT NULL REFERENCES marketers(id) ON DELETE CASCADE,
  category    TEXT NOT NULL,
  subject     TEXT NOT NULL,
  status      TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'answered', 'closed')),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE partner_ticket_messages (
  id          BIGSERIAL PRIMARY KEY,
  ticket_id   INTEGER NOT NULL REFERENCES partner_tickets(id) ON DELETE CASCADE,
  marketer_id INTEGER REFERENCES marketers(id) ON DELETE SET NULL,
  user_id     INTEGER REFERENCES users(id) ON DELETE SET NULL,
  body        TEXT NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX partner_ticket_messages_ticket ON partner_ticket_messages (ticket_id, created_at);

CREATE TABLE partner_notifications (
  id          BIGSERIAL PRIMARY KEY,
  marketer_id INTEGER NOT NULL REFERENCES marketers(id) ON DELETE CASCADE,
  title       TEXT NOT NULL,
  body        TEXT NOT NULL DEFAULT '',
  link        TEXT NOT NULL DEFAULT '',
  read_at     TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX partner_notifications_marketer ON partner_notifications (marketer_id, created_at DESC);

-- what marketers did, and anything that looks wrong (flag = needs a look)
CREATE TABLE partner_activity (
  id          BIGSERIAL PRIMARY KEY,
  marketer_id INTEGER REFERENCES marketers(id) ON DELETE SET NULL,
  action      TEXT NOT NULL,
  summary     TEXT NOT NULL DEFAULT '',
  flag        BOOLEAN NOT NULL DEFAULT FALSE,
  reviewed    BOOLEAN NOT NULL DEFAULT FALSE,
  ip          TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX partner_activity_time ON partner_activity (created_at DESC);
CREATE INDEX partner_activity_flag ON partner_activity (flag, reviewed) WHERE flag;
