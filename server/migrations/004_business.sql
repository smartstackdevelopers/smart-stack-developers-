-- 2-step sign-in (authenticator app). The secret is stored encrypted; recovery codes as hashes.
ALTER TABLE users ADD COLUMN totp_secret TEXT;
ALTER TABLE users ADD COLUMN totp_enabled BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE users ADD COLUMN totp_last_step BIGINT;
ALTER TABLE users ADD COLUMN recovery_codes JSONB NOT NULL DEFAULT '[]';

-- Clients (companies we quote, invoice and deliver for)
CREATE TABLE clients (
  id           SERIAL PRIMARY KEY,
  name         TEXT NOT NULL,
  company      TEXT NOT NULL DEFAULT '',
  email        TEXT NOT NULL DEFAULT '',
  phone        TEXT NOT NULL DEFAULT '',
  address      TEXT NOT NULL DEFAULT '',
  vat_number   TEXT NOT NULL DEFAULT '',
  notes        TEXT NOT NULL DEFAULT '',
  portal_token TEXT UNIQUE,
  portal_on    BOOLEAN NOT NULL DEFAULT FALSE,
  created_by   INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Leads pipeline on top of enquiries
ALTER TABLE enquiries ADD COLUMN value_gbp INTEGER;
ALTER TABLE enquiries ADD COLUMN follow_up_on DATE;
ALTER TABLE enquiries ADD COLUMN lost_reason TEXT;
ALTER TABLE enquiries ADD COLUMN closed_at TIMESTAMPTZ;
ALTER TABLE enquiries ADD COLUMN client_id INTEGER REFERENCES clients(id) ON DELETE SET NULL;
CREATE INDEX enquiries_follow_up ON enquiries (follow_up_on) WHERE follow_up_on IS NOT NULL;

-- Quotations and invoices. Lines: [{ "text": "...", "qty": 1, "price": 1250.00 }] (pounds)
CREATE TABLE quotes (
  id            SERIAL PRIMARY KEY,
  number        TEXT NOT NULL UNIQUE,
  client_id     INTEGER NOT NULL REFERENCES clients(id) ON DELETE RESTRICT,
  enquiry_id    INTEGER REFERENCES enquiries(id) ON DELETE SET NULL,
  title         TEXT NOT NULL,
  items         JSONB NOT NULL DEFAULT '[]',
  vat_rate      NUMERIC(5,2) NOT NULL DEFAULT 0,
  notes         TEXT NOT NULL DEFAULT '',
  status        TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'sent', 'accepted', 'declined')),
  valid_until   DATE,
  token         TEXT NOT NULL UNIQUE,
  sent_at       TIMESTAMPTZ,
  answered_at   TIMESTAMPTZ,
  answered_name TEXT,
  created_by    INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE invoices (
  id          SERIAL PRIMARY KEY,
  number      TEXT NOT NULL UNIQUE,
  client_id   INTEGER NOT NULL REFERENCES clients(id) ON DELETE RESTRICT,
  quote_id    INTEGER REFERENCES quotes(id) ON DELETE SET NULL,
  title       TEXT NOT NULL,
  items       JSONB NOT NULL DEFAULT '[]',
  vat_rate    NUMERIC(5,2) NOT NULL DEFAULT 0,
  notes       TEXT NOT NULL DEFAULT '',
  status      TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'sent', 'paid', 'void')),
  issue_date  DATE NOT NULL DEFAULT CURRENT_DATE,
  due_date    DATE,
  token       TEXT NOT NULL UNIQUE,
  sent_at     TIMESTAMPTZ,
  paid_at     TIMESTAMPTZ,
  created_by  INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Client portal: projects, progress updates and shared files
CREATE TABLE client_projects (
  id         SERIAL PRIMARY KEY,
  client_id  INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  title      TEXT NOT NULL,
  status     TEXT NOT NULL DEFAULT 'planning' CHECK (status IN ('planning', 'in_progress', 'review', 'done', 'on_hold')),
  progress   INTEGER NOT NULL DEFAULT 0 CHECK (progress BETWEEN 0 AND 100),
  start_date DATE,
  due_date   DATE,
  summary    TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE client_updates (
  id         SERIAL PRIMARY KEY,
  project_id INTEGER NOT NULL REFERENCES client_projects(id) ON DELETE CASCADE,
  text       TEXT NOT NULL,
  by_name    TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE client_files (
  id            SERIAL PRIMARY KEY,
  client_id     INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  project_id    INTEGER REFERENCES client_projects(id) ON DELETE SET NULL,
  file          TEXT NOT NULL UNIQUE,
  original_name TEXT NOT NULL,
  mime          TEXT NOT NULL,
  size          INTEGER NOT NULL,
  uploaded_by   INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Strategy-call bookings from the website
CREATE TABLE bookings (
  id           SERIAL PRIMARY KEY,
  name         TEXT NOT NULL,
  email        TEXT NOT NULL,
  company      TEXT NOT NULL DEFAULT '',
  phone        TEXT NOT NULL DEFAULT '',
  topic        TEXT NOT NULL DEFAULT '',
  starts_at    TIMESTAMPTZ NOT NULL,
  minutes      INTEGER NOT NULL DEFAULT 30,
  status       TEXT NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'cancelled', 'done', 'no_show')),
  token        TEXT NOT NULL UNIQUE,
  enquiry_id   INTEGER REFERENCES enquiries(id) ON DELETE SET NULL,
  ip           TEXT,
  cancelled_at TIMESTAMPTZ,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
-- one confirmed call per time slot
CREATE UNIQUE INDEX bookings_one_per_slot ON bookings (starts_at) WHERE status = 'confirmed';

-- Website visits without cookies: daily totals only. Visitor hashes use a daily secret,
-- are kept for two days to count unique visitors, and cannot be linked to a person.
CREATE TABLE page_views (day DATE NOT NULL, path TEXT NOT NULL, views INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, path));
CREATE TABLE page_referrers (day DATE NOT NULL, host TEXT NOT NULL, views INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, host));
CREATE TABLE page_devices (day DATE NOT NULL, device TEXT NOT NULL, views INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, device));
CREATE TABLE visit_days (day DATE PRIMARY KEY, visitors INTEGER NOT NULL DEFAULT 0);
CREATE TABLE visit_hashes (day DATE NOT NULL, hash TEXT NOT NULL, PRIMARY KEY (day, hash));

-- Reviews from real clients (invited by link, approved before showing)
CREATE TABLE reviews (
  id           SERIAL PRIMARY KEY,
  client_id    INTEGER REFERENCES clients(id) ON DELETE SET NULL,
  invited_name TEXT NOT NULL DEFAULT '',
  name         TEXT NOT NULL DEFAULT '',
  role         TEXT NOT NULL DEFAULT '',
  company      TEXT NOT NULL DEFAULT '',
  rating       INTEGER CHECK (rating BETWEEN 1 AND 5),
  text         TEXT NOT NULL DEFAULT '',
  consent      BOOLEAN NOT NULL DEFAULT FALSE,
  status       TEXT NOT NULL DEFAULT 'invited' CHECK (status IN ('invited', 'pending', 'approved', 'rejected')),
  token        TEXT NOT NULL UNIQUE,
  submitted_at TIMESTAMPTZ,
  created_by   INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Hiring: interviews and offer letters
CREATE TABLE interviews (
  id             SERIAL PRIMARY KEY,
  application_id INTEGER NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  starts_at      TIMESTAMPTZ NOT NULL,
  minutes        INTEGER NOT NULL DEFAULT 45,
  kind           TEXT NOT NULL DEFAULT 'video' CHECK (kind IN ('video', 'phone', 'onsite')),
  location       TEXT NOT NULL DEFAULT '',
  interviewers   TEXT NOT NULL DEFAULT '',
  status         TEXT NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'done', 'cancelled', 'no_show')),
  feedback       TEXT NOT NULL DEFAULT '',
  created_by     INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX interviews_when ON interviews (starts_at);
CREATE TABLE offers (
  id              SERIAL PRIMARY KEY,
  application_id  INTEGER NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  role            TEXT NOT NULL,
  salary          TEXT NOT NULL DEFAULT '',
  start_date      DATE,
  employment_type TEXT NOT NULL DEFAULT 'Full-time',
  location        TEXT NOT NULL DEFAULT '',
  hours           TEXT NOT NULL DEFAULT '',
  probation       TEXT NOT NULL DEFAULT '',
  benefits        TEXT NOT NULL DEFAULT '',
  extra           TEXT NOT NULL DEFAULT '',
  respond_by      DATE,
  token           TEXT NOT NULL UNIQUE,
  status          TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'sent', 'accepted', 'declined')),
  sent_at         TIMESTAMPTZ,
  answered_at     TIMESTAMPTZ,
  answered_name   TEXT,
  created_by      INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
