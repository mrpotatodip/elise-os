CREATE TABLE "golf_outlet_terminals" (
	"tenant_id" uuid NOT NULL,
	"terminal_id" uuid NOT NULL,
	"outlet_id" uuid,
	CONSTRAINT "golf_outlet_terminals_tenant_id_terminal_id_pk" PRIMARY KEY("tenant_id","terminal_id")
);
--> statement-breakpoint
CREATE TABLE "golf_outlets" (
	"tenant_id" uuid NOT NULL,
	"id" uuid NOT NULL,
	"store_id" uuid NOT NULL,
	"name" text NOT NULL,
	CONSTRAINT "golf_outlets_tenant_id_id_pk" PRIMARY KEY("tenant_id","id")
);
--> statement-breakpoint
ALTER TABLE "pos_order_lines" ADD COLUMN "terminal_id" uuid;--> statement-breakpoint
ALTER TABLE "golf_outlet_terminals" ADD CONSTRAINT "golf_outlet_terminals_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "golf_outlet_terminals" ADD CONSTRAINT "golf_outlet_terminals_tenant_id_terminal_id_tenant_terminals_tenant_id_id_fk" FOREIGN KEY ("tenant_id","terminal_id") REFERENCES "public"."tenant_terminals"("tenant_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "golf_outlet_terminals" ADD CONSTRAINT "golf_outlet_terminals_tenant_id_outlet_id_golf_outlets_tenant_id_id_fk" FOREIGN KEY ("tenant_id","outlet_id") REFERENCES "public"."golf_outlets"("tenant_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "golf_outlets" ADD CONSTRAINT "golf_outlets_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "golf_outlets" ADD CONSTRAINT "golf_outlets_tenant_id_store_id_tenant_stores_tenant_id_id_fk" FOREIGN KEY ("tenant_id","store_id") REFERENCES "public"."tenant_stores"("tenant_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "golf_outlet_terminals_tenant_id_outlet_id_index" ON "golf_outlet_terminals" USING btree ("tenant_id","outlet_id");--> statement-breakpoint
CREATE UNIQUE INDEX "golf_outlets_name" ON "golf_outlets" USING btree ("tenant_id","store_id",lower("name"));--> statement-breakpoint
ALTER TABLE "pos_order_lines" ADD CONSTRAINT "pos_order_lines_tenant_id_terminal_id_tenant_terminals_tenant_id_id_fk" FOREIGN KEY ("tenant_id","terminal_id") REFERENCES "public"."tenant_terminals"("tenant_id","id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
DO $$
DECLARE
  name text;
BEGIN
  FOREACH name IN ARRAY ARRAY['golf_outlets', 'golf_outlet_terminals'] LOOP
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
CREATE POLICY "store_scope" ON "golf_outlets" AS RESTRICTIVE
  USING (
    (SELECT nullif(current_setting('app.store_ids', true), '')) IS NULL
    OR "store_id" = ANY ((SELECT current_setting('app.store_ids', true))::uuid[])
  );--> statement-breakpoint
GRANT SELECT, INSERT ON "golf_outlets", "golf_outlet_terminals" TO elise_app;--> statement-breakpoint
-- A terminal's outlet is the one column that changes.
GRANT UPDATE ("outlet_id") ON "golf_outlet_terminals" TO elise_app;
