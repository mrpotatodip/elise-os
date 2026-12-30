ALTER TABLE "party_staff" ADD COLUMN "pin_verifier" text;--> statement-breakpoint
ALTER TABLE "party_staff" ADD COLUMN "offline_pin_verifier" text;--> statement-breakpoint
-- A PIN verifier is revoked by clearing it, so the audit log, which is never cleared, takes no copy of one.
CREATE OR REPLACE FUNCTION audit_row() RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
DECLARE
  secrets constant text[] := ARRAY['pin_verifier', 'offline_pin_verifier'];
BEGIN
  INSERT INTO audit_log (tenant_id, table_name, action, staff_id, terminal_id, before, after)
  VALUES (
    CASE WHEN TG_OP = 'DELETE' THEN OLD.tenant_id ELSE NEW.tenant_id END,
    TG_TABLE_NAME,
    lower(TG_OP),
    nullif(current_setting('app.staff_id', true), '')::uuid,
    nullif(current_setting('app.terminal_id', true), '')::uuid,
    CASE WHEN TG_OP <> 'INSERT' THEN to_jsonb(OLD) - secrets END,
    CASE WHEN TG_OP <> 'DELETE' THEN to_jsonb(NEW) - secrets END
  );
  RETURN NULL;
END $$;
