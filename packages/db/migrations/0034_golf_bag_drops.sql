CREATE TABLE "golf_bag_drops" (
	"tenant_id" uuid NOT NULL,
	"id" uuid NOT NULL,
	"store_id" uuid NOT NULL,
	"bag_tag" text NOT NULL,
	"clubs" integer NOT NULL,
	"taken_by" uuid NOT NULL,
	"taken_at" timestamp with time zone NOT NULL,
	"released_at" timestamp with time zone,
	CONSTRAINT "golf_bag_drops_tenant_id_id_pk" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "golf_bag_drops_clubs" CHECK ("golf_bag_drops"."clubs" between 1 and 99)
);
--> statement-breakpoint
ALTER TABLE "golf_bag_drops" ADD CONSTRAINT "golf_bag_drops_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "golf_bag_drops" ADD CONSTRAINT "golf_bag_drops_tenant_id_store_id_tenant_stores_tenant_id_id_fk" FOREIGN KEY ("tenant_id","store_id") REFERENCES "public"."tenant_stores"("tenant_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "golf_bag_drops" ADD CONSTRAINT "golf_bag_drops_tenant_id_taken_by_party_staff_tenant_id_party_id_fk" FOREIGN KEY ("tenant_id","taken_by") REFERENCES "public"."party_staff"("tenant_id","party_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "golf_bag_drops_tag" ON "golf_bag_drops" USING btree ("tenant_id",lower("bag_tag")) WHERE "golf_bag_drops"."released_at" is null;--> statement-breakpoint
ALTER TABLE "golf_bag_drops" OWNER TO elise_owner;--> statement-breakpoint
ALTER TABLE "golf_bag_drops" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "golf_bag_drops" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "golf_bag_drops"
  USING (tenant_id = (SELECT nullif(current_setting('app.tenant_id', true), ''))::uuid)
  WITH CHECK (tenant_id = (SELECT nullif(current_setting('app.tenant_id', true), ''))::uuid);--> statement-breakpoint
GRANT SELECT, INSERT ON "golf_bag_drops" TO elise_app;--> statement-breakpoint
CREATE TRIGGER "audit_row" AFTER INSERT OR UPDATE OR DELETE ON "golf_bag_drops" FOR EACH ROW EXECUTE FUNCTION audit_row();
--> statement-breakpoint
CREATE POLICY "store_scope" ON "golf_bag_drops" AS RESTRICTIVE
  USING (
    (SELECT nullif(current_setting('app.store_ids', true), '')) IS NULL
    OR "store_id" = ANY ((SELECT current_setting('app.store_ids', true))::uuid[])
  );
