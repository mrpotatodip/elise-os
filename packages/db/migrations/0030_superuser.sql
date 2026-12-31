CREATE TABLE "platform_superusers" (
	"login_id" uuid PRIMARY KEY NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "audit_log" ADD COLUMN "superuser_login_id" uuid;--> statement-breakpoint
ALTER TABLE "platform_superusers" ADD CONSTRAINT "platform_superusers_login_id_platform_logins_id_fk" FOREIGN KEY ("login_id") REFERENCES "public"."platform_logins"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform_superusers" OWNER TO elise_owner;--> statement-breakpoint
-- The superuser command grants and revokes (ADR 0038), and a request reads the right before any tenant is known. elise_app gets nothing.
GRANT SELECT ("login_id"), INSERT, DELETE ON "platform_superusers" TO elise_platform;--> statement-breakpoint
GRANT SELECT ("login_id") ON "platform_superusers" TO elise_auth;--> statement-breakpoint
-- The dashboard lists every tenant by name.
GRANT SELECT ("name") ON "tenants" TO elise_platform;--> statement-breakpoint
-- A switch from the dashboard records which superuser made it.
CREATE OR REPLACE FUNCTION audit_row() RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
DECLARE
  secrets constant text[] := ARRAY['pin_verifier', 'offline_pin_verifier', 'dead_pin_verifier', 'pairing_code_hash', 'credential_hash'];
BEGIN
  INSERT INTO audit_log (tenant_id, table_name, action, staff_id, terminal_id, superuser_login_id, before, after)
  VALUES (
    CASE WHEN TG_OP = 'DELETE' THEN OLD.tenant_id ELSE NEW.tenant_id END,
    TG_TABLE_NAME,
    lower(TG_OP),
    nullif(current_setting('app.staff_id', true), '')::uuid,
    nullif(current_setting('app.terminal_id', true), '')::uuid,
    nullif(current_setting('app.superuser_login_id', true), '')::uuid,
    CASE WHEN TG_OP <> 'INSERT' THEN to_jsonb(OLD) - secrets END,
    CASE WHEN TG_OP <> 'DELETE' THEN to_jsonb(NEW) - secrets END
  );
  RETURN NULL;
END $$;