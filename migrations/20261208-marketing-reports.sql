BEGIN;
CREATE TABLE marketing_report_snapshots (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  fingerprint text NOT NULL UNIQUE CHECK (fingerprint ~ '^[0-9a-f]{64}$'),
  saved_at timestamptz NOT NULL DEFAULT now(),
  report jsonb NOT NULL CHECK (
    jsonb_typeof(report)='object' AND report @> '{"version":1,"demo":false}'::jsonb
    AND report ?& ARRAY['scope','period','prior','generated','panels']
    AND report->>'scope' IN ('all','business','seo')
    AND jsonb_typeof(report->'panels')='array'
  )
);
CREATE FUNCTION reject_marketing_report_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Archived reports are immutable';
END;
$$;
CREATE TRIGGER marketing_reports_immutable BEFORE UPDATE OR DELETE OR TRUNCATE
ON marketing_report_snapshots FOR EACH STATEMENT EXECUTE FUNCTION reject_marketing_report_change();
COMMIT;
