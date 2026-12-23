-- Email marketing, part 2: follow-up emails, scheduled starts, link-click tracking,
-- website newsletter sign-ups (confirmed by email) and replies.

-- sign-ups wait as 'pending' until the person confirms from their inbox
ALTER TABLE contacts DROP CONSTRAINT IF EXISTS contacts_status_check;
ALTER TABLE contacts ADD CONSTRAINT contacts_status_check CHECK (status IN ('pending', 'subscribed', 'unsubscribed', 'bounced'));
ALTER TABLE contacts ADD COLUMN confirm_token TEXT UNIQUE;
ALTER TABLE contacts ADD COLUMN confirm_sent_at TIMESTAMPTZ;
ALTER TABLE contacts ADD COLUMN consent_at TIMESTAMPTZ;          -- when they confirmed a website sign-up
ALTER TABLE contacts ADD COLUMN replied_at TIMESTAMPTZ;
ALTER TABLE contacts ADD COLUMN last_clicked_at TIMESTAMPTZ;

-- up to three follow-ups: [{ "days": 3, "subject": "", "body": "" }]; send_at = scheduled start
ALTER TABLE campaigns ADD COLUMN followups JSONB NOT NULL DEFAULT '[]';
ALTER TABLE campaigns ADD COLUMN send_at TIMESTAMPTZ;

-- one row per contact per step (0 = first email, 1.. = follow-ups)
ALTER TABLE campaign_sends DROP CONSTRAINT IF EXISTS campaign_sends_campaign_id_contact_id_key;
ALTER TABLE campaign_sends ADD COLUMN step INTEGER NOT NULL DEFAULT 0;
ALTER TABLE campaign_sends ADD COLUMN send_after TIMESTAMPTZ;      -- not before this time
ALTER TABLE campaign_sends ADD COLUMN token TEXT UNIQUE;           -- for click links
ALTER TABLE campaign_sends ADD COLUMN message_id TEXT;             -- so follow-ups thread under the first email
ALTER TABLE campaign_sends ADD COLUMN clicks INTEGER NOT NULL DEFAULT 0;
ALTER TABLE campaign_sends ADD COLUMN clicked_at TIMESTAMPTZ;
ALTER TABLE campaign_sends ADD COLUMN replied_at TIMESTAMPTZ;
ALTER TABLE campaign_sends ADD CONSTRAINT campaign_sends_step_once UNIQUE (campaign_id, contact_id, step);
CREATE INDEX campaign_sends_due_idx ON campaign_sends (status, send_after);

CREATE TABLE email_clicks (
  id         BIGSERIAL PRIMARY KEY,
  send_id    INTEGER NOT NULL REFERENCES campaign_sends(id) ON DELETE CASCADE,
  url        TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX email_clicks_time_idx ON email_clicks (created_at);
