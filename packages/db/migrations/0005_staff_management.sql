CREATE TABLE "party_invites" (
	"tenant_id" uuid NOT NULL,
	"id" uuid NOT NULL,
	"party_id" uuid NOT NULL,
	"email" text,
	"phone" text,
	"token_hash" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"accepted_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "party_invites_tenant_id_id_pk" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "party_invites_tokenHash_unique" UNIQUE("token_hash"),
	CONSTRAINT "party_invites_to" CHECK (("party_invites"."email" is null) <> ("party_invites"."phone" is null))
);
--> statement-breakpoint
ALTER TABLE "party_staff" ADD COLUMN "pin_verifier" text;--> statement-breakpoint
ALTER TABLE "party_staff" ADD COLUMN "offline_pin_verifier" text;--> statement-breakpoint
ALTER TABLE "party_invites" ADD CONSTRAINT "party_invites_tenant_id_party_id_party_staff_tenant_id_party_id_fk" FOREIGN KEY ("tenant_id","party_id") REFERENCES "public"."party_staff"("tenant_id","party_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "party_invites_tenant_id_party_id_index" ON "party_invites" USING btree ("tenant_id","party_id");--> statement-breakpoint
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
--> statement-breakpoint
ALTER TABLE "party_invites" OWNER TO elise_owner;--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON "party_invites" TO elise_app;--> statement-breakpoint
ALTER TABLE "party_invites" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "party_invites" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "party_invites"
  USING ("tenant_id" = (SELECT nullif(current_setting('app.tenant_id', true), ''))::uuid)
  WITH CHECK ("tenant_id" = (SELECT nullif(current_setting('app.tenant_id', true), ''))::uuid);--> statement-breakpoint
-- An invite token names its tenant before any tenant is known, and elise_auth reads only the row of the one token it names.
GRANT SELECT ("tenant_id", "id", "party_id", "email", "token_hash", "expires_at", "accepted_at") ON "party_invites" TO elise_auth;--> statement-breakpoint
CREATE POLICY "auth_invite_token" ON "party_invites" FOR SELECT TO elise_auth
  USING ("token_hash" = (SELECT nullif(current_setting('app.invite_token_hash', true), '')));--> statement-breakpoint
-- An accepted invite may make the person's login. Sign-up stays off.
GRANT INSERT ON "platform_logins", "platform_accounts" TO elise_auth;
