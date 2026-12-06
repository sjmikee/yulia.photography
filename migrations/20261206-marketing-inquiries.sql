-- Apply after 20261003-client-workflow.sql. No historical records are created.
BEGIN;
CREATE TABLE marketing_inquiries (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  received_on date NOT NULL,
  source text NOT NULL CHECK (source IN ('google', 'instagram', 'facebook', 'referral', 'returning', 'direct', 'other', 'unknown')),
  channel text NOT NULL CHECK (channel IN ('whatsapp', 'instagram', 'phone', 'email', 'other', 'unknown')),
  session_id integer UNIQUE REFERENCES sessions(id),
  revision integer NOT NULL DEFAULT 1
);
CREATE INDEX marketing_inquiries_received_idx ON marketing_inquiries (received_on DESC, id DESC);
COMMIT;
