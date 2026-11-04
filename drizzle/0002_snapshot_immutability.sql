-- Publication state may change, but the content of a published snapshot may not.
CREATE FUNCTION mathos_snapshot_immutable() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF (to_jsonb(NEW) - 'is_current') IS DISTINCT FROM (to_jsonb(OLD) - 'is_current') THEN
    RAISE EXCEPTION 'Published snapshot content is immutable' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER published_snapshot_immutable
BEFORE UPDATE ON published_snapshots
FOR EACH ROW EXECUTE FUNCTION mathos_snapshot_immutable();
