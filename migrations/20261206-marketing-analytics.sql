-- Apply on an isolated Neon development branch first. No backfill or destructive change.
BEGIN;
CREATE TABLE IF NOT EXISTS marketing_inquiries (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  received_at timestamptz NOT NULL DEFAULT now(),
  acquisition_source text NOT NULL CHECK (acquisition_source IN
    ('google','instagram','facebook','referral','returning','direct','other','unknown')),
  contact_channel text NOT NULL CHECK (contact_channel IN ('whatsapp','instagram','phone','email','other')),
  client_id integer REFERENCES clients(id),
  session_id integer UNIQUE REFERENCES sessions(id),
  CHECK (session_id IS NULL OR client_id IS NOT NULL),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS marketing_inquiries_received_idx ON marketing_inquiries(received_at);
CREATE INDEX IF NOT EXISTS marketing_payments_date_idx ON session_payments(paid_on);
CREATE TABLE IF NOT EXISTS marketing_analytics_cache (
  cache_key text PRIMARY KEY,
  payload jsonb NOT NULL,
  refreshed_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS marketing_cache_expiry_idx ON marketing_analytics_cache(expires_at);
CREATE TABLE IF NOT EXISTS marketing_report_snapshots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL CHECK (kind IN ('weekly','monthly','business','seo','custom')),
  period_start date NOT NULL,
  period_end date NOT NULL CHECK (period_end >= period_start),
  snapshot jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  scheduled_key text UNIQUE
);
CREATE INDEX IF NOT EXISTS marketing_snapshots_created_idx ON marketing_report_snapshots(created_at DESC);
CREATE TABLE IF NOT EXISTS marketing_report_executions (
  execution_key text PRIMARY KEY,
  status text NOT NULL CHECK (status IN ('running','failed','complete')),
  updated_at timestamptz NOT NULL DEFAULT now(),
  attempts int NOT NULL DEFAULT 1,
  snapshot_id uuid REFERENCES marketing_report_snapshots(id),
  delivery text NOT NULL DEFAULT 'disabled' CHECK (delivery IN ('disabled','pending','sent','needs_review'))
);
COMMIT;
