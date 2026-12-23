-- WhatsApp by hand: people who agreed to WhatsApp messages (kept apart from the email list,
-- because agreeing to one is not agreeing to the other), message templates, and a log of
-- what the team sent. Nothing here sends on its own: each message is sent by a person.
CREATE TABLE wa_contacts (
  id            SERIAL PRIMARY KEY,
  phone         TEXT NOT NULL UNIQUE,              -- digits with the country code, e.g. 447700900123
  name          TEXT NOT NULL DEFAULT '',
  company       TEXT NOT NULL DEFAULT '',
  email         TEXT NOT NULL DEFAULT '',
  tags          JSONB NOT NULL DEFAULT '[]',
  status        TEXT NOT NULL DEFAULT 'opted_in' CHECK (status IN ('opted_in', 'opted_out')),
  consent       TEXT NOT NULL DEFAULT '',          -- how they agreed: the form they ticked, or the team's note
  consent_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  opted_out_at  TIMESTAMPTZ,
  last_sent_at  TIMESTAMPTZ,
  replied_at    TIMESTAMPTZ,
  notes         TEXT NOT NULL DEFAULT '',
  created_by    INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX wa_contacts_status ON wa_contacts (status);

CREATE TABLE wa_templates (
  id         SERIAL PRIMARY KEY,
  name       TEXT NOT NULL,
  body       TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE wa_messages (
  id          SERIAL PRIMARY KEY,
  kind        TEXT NOT NULL DEFAULT 'outreach' CHECK (kind IN ('outreach', 'reminder')),
  contact_id  INTEGER REFERENCES wa_contacts(id) ON DELETE CASCADE,
  booking_id  INTEGER REFERENCES bookings(id) ON DELETE CASCADE,
  phone       TEXT NOT NULL,
  body        TEXT NOT NULL,
  template_id INTEGER REFERENCES wa_templates(id) ON DELETE SET NULL,
  user_id     INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX wa_messages_created ON wa_messages (created_at DESC);

-- call reminders: by email an hour before (automatic), and on WhatsApp if the visitor asked (sent by the team)
ALTER TABLE bookings ADD COLUMN wa_reminder BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE bookings ADD COLUMN reminded_at TIMESTAMPTZ;
ALTER TABLE bookings ADD COLUMN wa_reminded_at TIMESTAMPTZ;

INSERT INTO wa_templates (name, body) VALUES
('Follow-up after an enquiry', 'Hi {{first_name|there}}, this is Smart Stack Developers. Thanks for getting in touch about your project. Would a quick 15-minute call this week help? You can pick a time here: https://smartstack-developers.vercel.app/book'),
('New guide', 'Hi {{first_name|there}}, we have just published a short guide you may find useful: [paste the link]. Any questions, just reply here.');
