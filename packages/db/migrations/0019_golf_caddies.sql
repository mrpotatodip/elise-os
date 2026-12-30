CREATE TABLE "golf_caddies" (
	"tenant_id" uuid NOT NULL,
	"party_id" uuid NOT NULL,
	"number" text NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	CONSTRAINT "golf_caddies_tenant_id_party_id_pk" PRIMARY KEY("tenant_id","party_id"),
	CONSTRAINT "golf_caddies_status" CHECK ("golf_caddies"."status" in ('active', 'ended'))
);
--> statement-breakpoint
ALTER TABLE "golf_rounds" ADD COLUMN "caddie_id" uuid;--> statement-breakpoint
ALTER TABLE "golf_caddies" ADD CONSTRAINT "golf_caddies_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "golf_caddies" ADD CONSTRAINT "golf_caddies_tenant_id_party_id_parties_tenant_id_id_fk" FOREIGN KEY ("tenant_id","party_id") REFERENCES "public"."parties"("tenant_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "golf_caddies_active_number" ON "golf_caddies" USING btree ("tenant_id",lower("number")) WHERE "golf_caddies"."status" = 'active';--> statement-breakpoint
ALTER TABLE "golf_rounds" ADD CONSTRAINT "golf_rounds_tenant_id_caddie_id_golf_caddies_tenant_id_party_id_fk" FOREIGN KEY ("tenant_id","caddie_id") REFERENCES "public"."golf_caddies"("tenant_id","party_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "golf_caddies" OWNER TO elise_owner;--> statement-breakpoint
ALTER TABLE "golf_caddies" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "golf_caddies" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "golf_caddies"
  USING (tenant_id = (SELECT nullif(current_setting('app.tenant_id', true), ''))::uuid)
  WITH CHECK (tenant_id = (SELECT nullif(current_setting('app.tenant_id', true), ''))::uuid);--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON "golf_caddies" TO elise_app;--> statement-breakpoint
-- A round's caddie is the only thing about it that changes yet.
GRANT UPDATE ("caddie_id") ON "golf_rounds" TO elise_app;--> statement-breakpoint
-- Every change to the caddie list writes the audit log, with the function 0003 made.
CREATE TRIGGER "audit_row" AFTER INSERT OR UPDATE OR DELETE ON "golf_caddies" FOR EACH ROW EXECUTE FUNCTION audit_row();