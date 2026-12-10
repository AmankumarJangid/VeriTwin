-- Migration 002: Ensure lifecycle_events remains append-only except during authorized
-- transaction-local cascade purge (veritwin.allow_cascade_purge = 'on').
CREATE OR REPLACE FUNCTION forbid_event_mutation() RETURNS trigger AS $$
BEGIN
  IF TG_OP = 'DELETE' AND current_setting('veritwin.allow_cascade_purge', true) = 'on' THEN
    RETURN OLD;
  END IF;
  RAISE EXCEPTION 'lifecycle_events is append-only';
END;
$$ LANGUAGE plpgsql;
