CREATE TABLE "golf_memberships" (
	"tenant_id" uuid NOT NULL,
	"id" uuid NOT NULL,
	"party_id" uuid NOT NULL,
	"number" text NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	CONSTRAINT "golf_memberships_tenant_id_id_pk" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "golf_memberships_status" CHECK ("golf_memberships"."status" in ('active', 'ended'))
);
--> statement-breakpoint
ALTER TABLE "golf_memberships" ADD CONSTRAINT "golf_memberships_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "golf_memberships" ADD CONSTRAINT "golf_memberships_tenant_id_party_id_parties_tenant_id_id_fk" FOREIGN KEY ("tenant_id","party_id") REFERENCES "public"."parties"("tenant_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "golf_memberships_number" ON "golf_memberships" USING btree ("tenant_id",lower("number"));--> statement-breakpoint
CREATE UNIQUE INDEX "golf_memberships_active_holder" ON "golf_memberships" USING btree ("tenant_id","party_id") WHERE "golf_memberships"."status" = 'active';--> statement-breakpoint
ALTER TABLE "golf_memberships" OWNER TO elise_owner;--> statement-breakpoint
ALTER TABLE "golf_memberships" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "golf_memberships" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "golf_memberships"
  USING (tenant_id = (SELECT nullif(current_setting('app.tenant_id', true), ''))::uuid)
  WITH CHECK (tenant_id = (SELECT nullif(current_setting('app.tenant_id', true), ''))::uuid);--> statement-breakpoint
GRANT SELECT, INSERT ON "golf_memberships" TO elise_app;--> statement-breakpoint
-- A membership only ever ends: its holder and number are never changed.
GRANT UPDATE ("status") ON "golf_memberships" TO elise_app;--> statement-breakpoint
CREATE TRIGGER "audit_row" AFTER INSERT OR UPDATE OR DELETE ON "golf_memberships" FOR EACH ROW EXECUTE FUNCTION audit_row();--> statement-breakpoint
-- Gives membership.manage to the roles that manage caddies, in every tenant with golf on: nobody can grant what they do not hold (ADR 0022).
-- Forced row-level security would hide every tenant's rows from the migrating user, so it is lifted for this transaction only.
ALTER TABLE "access_roles" NO FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "tenant_modules" NO FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "audit_log" NO FORCE ROW LEVEL SECURITY;--> statement-breakpoint
UPDATE "access_roles" AS r SET "permissions" = array_append(r."permissions", 'membership.manage')
WHERE 'caddie.manage' = ANY (r."permissions")
  AND NOT 'membership.manage' = ANY (r."permissions")
  AND EXISTS (SELECT 1 FROM "tenant_modules" m WHERE m."tenant_id" = r."tenant_id" AND m."module" = 'golf' AND m."enabled");--> statement-breakpoint
ALTER TABLE "access_roles" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "tenant_modules" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "audit_log" FORCE ROW LEVEL SECURITY;
