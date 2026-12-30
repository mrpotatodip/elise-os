CREATE TABLE "tenant_terminals" (
	"tenant_id" uuid NOT NULL,
	"id" uuid NOT NULL,
	"store_id" uuid NOT NULL,
	"code" text NOT NULL,
	"pairing_code_hash" text,
	"pairing_expires_at" timestamp with time zone,
	"credential_hash" text,
	"revoked_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "tenant_terminals_tenant_id_id_pk" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "tenant_terminals_pairingCodeHash_unique" UNIQUE("pairing_code_hash"),
	CONSTRAINT "tenant_terminals_credentialHash_unique" UNIQUE("credential_hash"),
	CONSTRAINT "tenant_terminals_tenantId_code_unique" UNIQUE("tenant_id","code"),
	CONSTRAINT "tenant_terminals_code" CHECK ("tenant_terminals"."code" ~ '^[A-Z0-9]{1,8}$'),
	CONSTRAINT "tenant_terminals_pairing" CHECK (("tenant_terminals"."pairing_code_hash" is null) = ("tenant_terminals"."pairing_expires_at" is null))
);
--> statement-breakpoint
ALTER TABLE "party_staff" ADD COLUMN "dead_pin_verifier" text;--> statement-breakpoint
ALTER TABLE "tenant_terminals" ADD CONSTRAINT "tenant_terminals_tenant_id_store_id_tenant_stores_tenant_id_id_fk" FOREIGN KEY ("tenant_id","store_id") REFERENCES "public"."tenant_stores"("tenant_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tenant_terminals" OWNER TO elise_owner;--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON "tenant_terminals" TO elise_app;--> statement-breakpoint
ALTER TABLE "tenant_terminals" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "tenant_terminals" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "tenant_terminals"
  USING ("tenant_id" = (SELECT nullif(current_setting('app.tenant_id', true), ''))::uuid)
  WITH CHECK ("tenant_id" = (SELECT nullif(current_setting('app.tenant_id', true), ''))::uuid);--> statement-breakpoint
CREATE POLICY "store_scope" ON "tenant_terminals" AS RESTRICTIVE
  USING (
    (SELECT nullif(current_setting('app.store_ids', true), '')) IS NULL
    OR "store_id" = ANY ((SELECT current_setting('app.store_ids', true))::uuid[])
  );--> statement-breakpoint
-- A pairing code or a device credential names its tenant before any tenant is known, and elise_auth reads only the row of the one secret it names.
GRANT SELECT ("tenant_id", "id", "store_id", "pairing_code_hash", "pairing_expires_at", "credential_hash", "revoked_at") ON "tenant_terminals" TO elise_auth;--> statement-breakpoint
CREATE POLICY "auth_terminal_secret" ON "tenant_terminals" FOR SELECT TO elise_auth
  USING (
    "pairing_code_hash" = (SELECT nullif(current_setting('app.pairing_code_hash', true), ''))
    OR "credential_hash" = (SELECT nullif(current_setting('app.device_credential_hash', true), ''))
  );--> statement-breakpoint
-- The audit log takes no copy of a PIN verifier or of the hash of a secret.
CREATE OR REPLACE FUNCTION audit_row() RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
DECLARE
  secrets constant text[] := ARRAY['pin_verifier', 'offline_pin_verifier', 'dead_pin_verifier', 'pairing_code_hash', 'credential_hash'];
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
END $$;--> statement-breakpoint
CREATE TRIGGER "audit_row" AFTER INSERT OR UPDATE OR DELETE ON "tenant_terminals" FOR EACH ROW EXECUTE FUNCTION audit_row();
