-- Social posts planned by the team (posted by a person; no network APIs)
CREATE TABLE social_posts (
  id         SERIAL PRIMARY KEY,
  platform   TEXT NOT NULL CHECK (platform IN ('linkedin', 'facebook', 'instagram', 'x', 'other')),
  body       TEXT NOT NULL,
  link       TEXT NOT NULL DEFAULT '',
  image      TEXT,
  plan_on    DATE,
  status     TEXT NOT NULL DEFAULT 'idea' CHECK (status IN ('idea', 'ready', 'posted')),
  posted_at  TIMESTAMPTZ,
  post_url   TEXT NOT NULL DEFAULT '',
  notes      TEXT NOT NULL DEFAULT '',
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX social_posts_plan ON social_posts (plan_on);

-- Tagged links for campaigns (utm_source / medium / campaign / content)
CREATE TABLE campaign_links (
  id         SERIAL PRIMARY KEY,
  name       TEXT NOT NULL,
  target     TEXT NOT NULL,           -- a page of the site: /book, /insights/x ...
  source     TEXT NOT NULL,
  medium     TEXT NOT NULL,
  campaign   TEXT NOT NULL,
  content    TEXT NOT NULL DEFAULT '',
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Website and API checks every few minutes (kept 30 days) and the current state of each
CREATE TABLE uptime_checks (
  id         BIGSERIAL PRIMARY KEY,
  target     TEXT NOT NULL,
  ok         BOOLEAN NOT NULL,
  status     INTEGER,
  ms         INTEGER,
  error      TEXT,
  checked_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX uptime_checks_at ON uptime_checks (target, checked_at DESC);
CREATE TABLE uptime_state (
  target     TEXT PRIMARY KEY,
  fails      INTEGER NOT NULL DEFAULT 0,
  down_since TIMESTAMPTZ,
  alerted    BOOLEAN NOT NULL DEFAULT FALSE
);

-- once-a-day jobs (the team digest) remember the last day they ran
CREATE TABLE job_runs (name TEXT PRIMARY KEY, last_day DATE NOT NULL);
