-- Admin users. Roles decide which sections a person can open (see src/roles.js).
CREATE TABLE users (
  id              SERIAL PRIMARY KEY,
  email           TEXT NOT NULL UNIQUE,
  name            TEXT NOT NULL,
  role            TEXT NOT NULL CHECK (role IN ('super_admin', 'admin', 'hr', 'editor', 'sales')),
  password_hash   TEXT NOT NULL,
  active          BOOLEAN NOT NULL DEFAULT TRUE,
  token_version   INTEGER NOT NULL DEFAULT 0,
  failed_attempts INTEGER NOT NULL DEFAULT 0,
  locked_until    TIMESTAMPTZ,
  last_login_at   TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Proposal / contact form submissions
CREATE TABLE enquiries (
  id          SERIAL PRIMARY KEY,
  name        TEXT NOT NULL,
  email       TEXT NOT NULL,
  phone       TEXT,
  service     TEXT,
  budget      TEXT,
  message     TEXT NOT NULL,
  nda         BOOLEAN NOT NULL DEFAULT FALSE,
  page        TEXT,
  status      TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'contacted', 'qualified', 'proposal', 'won', 'lost', 'spam')),
  assigned_to INTEGER REFERENCES users(id) ON DELETE SET NULL,
  notes       JSONB NOT NULL DEFAULT '[]',
  ip          TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX enquiries_created ON enquiries (created_at DESC);

-- Job posts shown on /careers
CREATE TABLE jobs (
  id              SERIAL PRIMARY KEY,
  slug            TEXT NOT NULL UNIQUE,
  title           TEXT NOT NULL,
  department      TEXT NOT NULL DEFAULT '',
  location        TEXT NOT NULL DEFAULT 'London, UK',
  work_type       TEXT NOT NULL DEFAULT 'Remote' CHECK (work_type IN ('Remote', 'Hybrid', 'On-site')),
  employment_type TEXT NOT NULL DEFAULT 'Full-time' CHECK (employment_type IN ('Full-time', 'Part-time', 'Contract', 'Freelance', 'Internship')),
  experience      TEXT NOT NULL DEFAULT '',
  salary          TEXT NOT NULL DEFAULT '',
  summary         TEXT NOT NULL DEFAULT '',
  description     TEXT NOT NULL DEFAULT '',
  requirements    JSONB NOT NULL DEFAULT '[]',
  benefits        JSONB NOT NULL DEFAULT '[]',
  status          TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'open', 'closed')),
  closes_at       DATE,
  published_at    TIMESTAMPTZ,
  created_by      INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Applications sent from a job page
CREATE TABLE applications (
  id           SERIAL PRIMARY KEY,
  job_id       INTEGER REFERENCES jobs(id) ON DELETE SET NULL,
  job_title    TEXT NOT NULL,
  name         TEXT NOT NULL,
  email        TEXT NOT NULL,
  phone        TEXT,
  location     TEXT,
  linkedin     TEXT,
  portfolio    TEXT,
  cover_letter TEXT,
  cv_file      TEXT,
  cv_name      TEXT,
  stage        TEXT NOT NULL DEFAULT 'new' CHECK (stage IN ('new', 'screening', 'interview', 'offer', 'hired', 'rejected')),
  rating       INTEGER CHECK (rating BETWEEN 1 AND 5),
  notes        JSONB NOT NULL DEFAULT '[]',
  ip           TEXT,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX applications_job ON applications (job_id);
CREATE INDEX applications_created ON applications (created_at DESC);

-- Insights / blog guides
CREATE TABLE posts (
  id           SERIAL PRIMARY KEY,
  slug         TEXT NOT NULL UNIQUE,
  title        TEXT NOT NULL,
  kicker       TEXT NOT NULL DEFAULT 'Buyer Guide',
  topic        TEXT NOT NULL DEFAULT '',
  excerpt      TEXT NOT NULL DEFAULT '',
  cover        TEXT NOT NULL DEFAULT '',
  tags         JSONB NOT NULL DEFAULT '[]',
  service      TEXT,
  seo_title    TEXT NOT NULL DEFAULT '',
  seo_desc     TEXT NOT NULL DEFAULT '',
  body         TEXT NOT NULL DEFAULT '',
  faqs         JSONB NOT NULL DEFAULT '[]',
  status       TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
  featured     BOOLEAN NOT NULL DEFAULT FALSE,
  published_at DATE,
  author_id    INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Success stories: live client sites and product demos
CREATE TABLE projects (
  id         SERIAL PRIMARY KEY,
  slug       TEXT NOT NULL UNIQUE,
  title      TEXT NOT NULL,
  industry   TEXT NOT NULL DEFAULT '',
  tags       JSONB NOT NULL DEFAULT '[]',
  kind       TEXT NOT NULL DEFAULT 'demo' CHECK (kind IN ('live', 'demo')),
  year       INTEGER,
  cover      TEXT NOT NULL DEFAULT '',
  live_url   TEXT NOT NULL DEFAULT '',
  video_url  TEXT NOT NULL DEFAULT '',
  summary    TEXT NOT NULL DEFAULT '',
  challenge  TEXT NOT NULL DEFAULT '',
  solution   TEXT NOT NULL DEFAULT '',
  results    JSONB NOT NULL DEFAULT '[]',
  gallery    JSONB NOT NULL DEFAULT '[]',
  status     TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published')),
  sort       INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Uploaded images (public) and CVs (private)
CREATE TABLE media (
  id            SERIAL PRIMARY KEY,
  file          TEXT NOT NULL UNIQUE,
  original_name TEXT NOT NULL,
  mime          TEXT NOT NULL,
  size          INTEGER NOT NULL,
  width         INTEGER,
  height        INTEGER,
  uploaded_by   INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE settings (
  key   TEXT PRIMARY KEY,
  value JSONB NOT NULL
);

-- Who changed what, and when
CREATE TABLE audit_log (
  id         BIGSERIAL PRIMARY KEY,
  user_id    INTEGER REFERENCES users(id) ON DELETE SET NULL,
  user_name  TEXT,
  action     TEXT NOT NULL,
  entity     TEXT NOT NULL,
  entity_id  TEXT,
  summary    TEXT,
  ip         TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX audit_created ON audit_log (created_at DESC);
