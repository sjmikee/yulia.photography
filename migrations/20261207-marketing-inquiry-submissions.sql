BEGIN;
ALTER TABLE marketing_inquiries ADD COLUMN submission_key uuid UNIQUE;
COMMIT;
