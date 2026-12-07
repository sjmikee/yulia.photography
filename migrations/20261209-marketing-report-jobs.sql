BEGIN;
CREATE TABLE marketing_report_jobs (
  cadence text NOT NULL CHECK (cadence IN ('weekly','monthly')),
  period_start date NOT NULL,
  period_end date NOT NULL CHECK (period_end >= period_start),
  PRIMARY KEY (cadence, period_start, period_end),
  attempts integer NOT NULL DEFAULT 0,
  retry_at timestamptz NOT NULL DEFAULT now(),
  lease_token uuid,
  lease_until timestamptz,
  snapshot_id bigint UNIQUE REFERENCES marketing_report_snapshots(id),
  last_error text,
  CHECK ((lease_token IS NULL) = (lease_until IS NULL))
);
COMMIT;
