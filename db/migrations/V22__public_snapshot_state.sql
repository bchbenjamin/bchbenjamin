CREATE TABLE public_snapshot_state (
 id INTEGER PRIMARY KEY CHECK (id=1),
 revision BIGINT NOT NULL DEFAULT 1,
 published_revision BIGINT NOT NULL DEFAULT 0,
 lease_id UUID,
 lease_until TIMESTAMPTZ,
 published_at TIMESTAMPTZ,
 last_error TEXT
);
INSERT INTO public_snapshot_state(id) VALUES (1);

-- Mark changes within the same database transaction as their source mutation.
CREATE FUNCTION mark_public_snapshot_dirty() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 UPDATE public_snapshot_state SET revision=revision+1 WHERE id=1;
 RETURN NULL;
END
$$;
DO $$
DECLARE t text;
BEGIN
 FOREACH t IN ARRAY ARRAY['profile','projects','experience','education','achievements','skill_groups','skills','media_assets','media_relationships','site_configuration','portfolio_notifications']
 LOOP
  EXECUTE format('CREATE TRIGGER snapshot_dirty AFTER INSERT OR UPDATE OR DELETE ON %I FOR EACH STATEMENT EXECUTE FUNCTION mark_public_snapshot_dirty()',t);
 END LOOP;
END
$$;
