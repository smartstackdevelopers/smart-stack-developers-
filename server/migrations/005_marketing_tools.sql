-- Marketing tools: where leads come from, referrals, the cost calculator, the newsletter
-- welcome series, service + city pages, events, and counted clicks on the website.

-- where an enquiry came from (worked out from the first page of the visit; the website keeps
-- nothing in the visitor's browser): channel + the raw details
ALTER TABLE enquiries ADD COLUMN source TEXT NOT NULL DEFAULT '';
ALTER TABLE enquiries ADD COLUMN utm JSONB NOT NULL DEFAULT '{}';
ALTER TABLE enquiries ADD COLUMN referred_by INTEGER REFERENCES clients(id) ON DELETE SET NULL;
CREATE INDEX enquiries_source_idx ON enquiries (source);

-- a client's own referral link: /?ref=<code>
ALTER TABLE clients ADD COLUMN ref_code TEXT UNIQUE;

-- the word or phrase a guide is written for (the SEO helper checks it)
ALTER TABLE posts ADD COLUMN focus_kw TEXT NOT NULL DEFAULT '';
-- the picture LinkedIn and others show when the guide is shared (made in the admin)
ALTER TABLE posts ADD COLUMN share_image TEXT NOT NULL DEFAULT '';

-- emails that go out by themselves; 'welcome' = the series a new subscriber gets
ALTER TABLE campaigns ADD COLUMN automation TEXT UNIQUE;
INSERT INTO campaigns (name, subject, body, audience, followups, status, automation) VALUES (
  'Welcome series (new newsletter subscribers)',
  'Welcome to Smart Stack Developers',
  E'Hi {{first_name|there}},\n\nThank you for confirming your subscription. I am writing from Smart Stack Developers, a London team that builds websites, custom software and AI automation for growing businesses.\n\nWhat to expect from us: practical guides once or twice a month, written for people who buy software rather than build it. No hard sell.\n\nA good place to start is our guides page:\nhttps://smartstack-developers.vercel.app/insights\n\nIf you already have a project in mind, simply reply to this email. A senior engineer reads every reply.\n\nBest regards,\nSmart Stack Developers',
  '{"tags": []}',
  E'[{"days": 3, "subject": "What we have built for clients", "body": "Hi {{first_name|there}},\\n\\nA quick look at our work: live client sites and working product demos across healthcare, housing, automotive and more.\\n\\nhttps://smartstack-developers.vercel.app/success-stories\\n\\nEach page explains the problem, what we built and how. If one of them is close to what you need, reply and we will walk you through it.\\n\\nBest regards,\\nSmart Stack Developers"}, {"days": 4, "subject": "How we keep projects on track", "body": "Hi {{first_name|there}},\\n\\nMost software projects go wrong in the same few ways: unclear scope, long silences, and code the client does not own.\\n\\nThis is how we avoid them: small senior teams, a working demo every week, and your code and accounts in your name from day one.\\n\\nhttps://smartstack-developers.vercel.app/how-we-work\\n\\nBest regards,\\nSmart Stack Developers"}, {"days": 5, "subject": "A rough price for your project, in two minutes", "body": "Hi {{first_name|there}},\\n\\nIf you are planning a website, app or AI tool, our cost calculator gives you a rough price range and timeline in about two minutes:\\nhttps://smartstack-developers.vercel.app/cost-calculator\\n\\nOr book a free 30-minute call with a senior engineer, with no obligation:\\nhttps://smartstack-developers.vercel.app/book\\n\\nThis is the last email in our welcome series. From now on you will only get our occasional guides.\\n\\nBest regards,\\nSmart Stack Developers"}]',
  'draft', 'welcome'
);

-- the cost calculator: what the visitor chose and the range they saw
CREATE TABLE estimates (
  id          SERIAL PRIMARY KEY,
  token       TEXT NOT NULL UNIQUE,
  name        TEXT NOT NULL,
  email       TEXT NOT NULL,
  company     TEXT NOT NULL DEFAULT '',
  phone       TEXT NOT NULL DEFAULT '',
  notes       TEXT NOT NULL DEFAULT '',
  answers     JSONB NOT NULL DEFAULT '{}',
  low_gbp     INTEGER NOT NULL,
  high_gbp    INTEGER NOT NULL,
  weeks_low   INTEGER NOT NULL,
  weeks_high  INTEGER NOT NULL,
  enquiry_id  INTEGER REFERENCES enquiries(id) ON DELETE SET NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- "Web development in Manchester": one page per service and city, each with its own text
CREATE TABLE landing_pages (
  id          SERIAL PRIMARY KEY,
  slug        TEXT NOT NULL UNIQUE,
  title       TEXT NOT NULL,
  service     TEXT,
  city        TEXT NOT NULL DEFAULT '',
  intro       TEXT NOT NULL DEFAULT '',
  body        TEXT NOT NULL DEFAULT '',
  faqs        JSONB NOT NULL DEFAULT '[]',
  cover       TEXT NOT NULL DEFAULT '',
  seo_title   TEXT NOT NULL DEFAULT '',
  seo_desc    TEXT NOT NULL DEFAULT '',
  status      TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- webinars and events people register for
CREATE TABLE events (
  id          SERIAL PRIMARY KEY,
  slug        TEXT NOT NULL UNIQUE,
  title       TEXT NOT NULL,
  summary     TEXT NOT NULL DEFAULT '',
  body        TEXT NOT NULL DEFAULT '',
  starts_at   TIMESTAMPTZ,
  minutes     INTEGER NOT NULL DEFAULT 60,
  place       TEXT NOT NULL DEFAULT 'Online',
  join_link   TEXT NOT NULL DEFAULT '',
  capacity    INTEGER,
  cover       TEXT NOT NULL DEFAULT '',
  status      TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'cancelled')),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE event_signups (
  id          SERIAL PRIMARY KEY,
  event_id    INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  name        TEXT NOT NULL,
  email       TEXT NOT NULL,
  company     TEXT NOT NULL DEFAULT '',
  token       TEXT NOT NULL UNIQUE,
  status      TEXT NOT NULL DEFAULT 'registered' CHECK (status IN ('registered', 'cancelled', 'attended')),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (event_id, email)
);

-- counted actions on the website (WhatsApp button, announcement, calculator...): daily totals only
CREATE TABLE page_events (day DATE NOT NULL, name TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, name));
