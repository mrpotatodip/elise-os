CREATE TABLE "golf_passports" (
	"tenant_id" uuid NOT NULL,
	"order_id" uuid NOT NULL,
	"number" text NOT NULL,
	"paper_serial" text NOT NULL,
	CONSTRAINT "golf_passports_tenant_id_order_id_pk" PRIMARY KEY("tenant_id","order_id"),
	CONSTRAINT "golf_passports_number" UNIQUE("tenant_id","number")
);
--> statement-breakpoint
CREATE TABLE "golf_rounds" (
	"tenant_id" uuid NOT NULL,
	"order_id" uuid NOT NULL,
	"state" text DEFAULT 'checked_in' NOT NULL,
	"holes" integer,
	"cart_number" text,
	"tee_time" integer,
	CONSTRAINT "golf_rounds_tenant_id_order_id_pk" PRIMARY KEY("tenant_id","order_id"),
	CONSTRAINT "golf_rounds_state" CHECK ("golf_rounds"."state" in ('checked_in', 'started', 'finished', 'partial', 'cancelled')),
	CONSTRAINT "golf_rounds_holes" CHECK ("golf_rounds"."holes" in (9, 18, 27, 36)),
	CONSTRAINT "golf_rounds_tee_time" CHECK ("golf_rounds"."tee_time" between 0 and 1439)
);
--> statement-breakpoint
ALTER TABLE "pos_orders" ADD COLUMN "order_type" text;--> statement-breakpoint
ALTER TABLE "golf_passports" ADD CONSTRAINT "golf_passports_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "golf_passports" ADD CONSTRAINT "golf_passports_tenant_id_order_id_pos_orders_tenant_id_id_fk" FOREIGN KEY ("tenant_id","order_id") REFERENCES "public"."pos_orders"("tenant_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "golf_rounds" ADD CONSTRAINT "golf_rounds_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "golf_rounds" ADD CONSTRAINT "golf_rounds_tenant_id_order_id_golf_passports_tenant_id_order_id_fk" FOREIGN KEY ("tenant_id","order_id") REFERENCES "public"."golf_passports"("tenant_id","order_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "golf_passports_paper_serial" ON "golf_passports" USING btree ("tenant_id",lower("paper_serial"));--> statement-breakpoint
DO $$
DECLARE
  name text;
BEGIN
  FOREACH name IN ARRAY ARRAY['golf_passports', 'golf_rounds'] LOOP
    EXECUTE format('ALTER TABLE %I OWNER TO elise_owner', name);
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', name);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', name);
    EXECUTE format(
      'CREATE POLICY tenant_isolation ON %I
        USING (tenant_id = (SELECT nullif(current_setting(''app.tenant_id'', true), ''''))::uuid)
        WITH CHECK (tenant_id = (SELECT nullif(current_setting(''app.tenant_id'', true), ''''))::uuid)',
      name
    );
  END LOOP;
END $$;--> statement-breakpoint
-- Nothing changes a passport or a round yet; a route that does grants it.
GRANT SELECT, INSERT ON "golf_passports", "golf_rounds" TO elise_app;