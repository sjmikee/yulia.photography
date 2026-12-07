BEGIN;
CREATE TABLE marketing_report_deliveries (
  snapshot_id bigint PRIMARY KEY REFERENCES marketing_report_snapshots(id),
  destination_key text NOT NULL CHECK (destination_key ~ '^[0-9a-f]{64}$'),
  state text NOT NULL DEFAULT 'pending' CHECK (state IN ('pending','uncertain','accepted','rejected')),
  updated_at timestamptz NOT NULL DEFAULT now(),
  provider_id text
);
COMMIT;
