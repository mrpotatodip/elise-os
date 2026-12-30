CREATE TABLE "pos_order_groups" (
	"tenant_id" uuid NOT NULL,
	"id" uuid NOT NULL,
	"store_id" uuid NOT NULL,
	"name" text NOT NULL,
	"organiser_id" uuid,
	CONSTRAINT "pos_order_groups_tenant_id_id_pk" PRIMARY KEY("tenant_id","id")
);
--> statement-breakpoint
CREATE TABLE "pos_order_line_modifiers" (
	"tenant_id" uuid NOT NULL,
	"line_id" uuid NOT NULL,
	"position" integer NOT NULL,
	"choice_id" uuid NOT NULL,
	"sku_id" uuid NOT NULL,
	"tax_class_id" uuid NOT NULL,
	"standard_price" bigint NOT NULL,
	"unit_price" bigint NOT NULL,
	"price_row_id" uuid NOT NULL,
	CONSTRAINT "pos_order_line_modifiers_tenant_id_line_id_position_pk" PRIMARY KEY("tenant_id","line_id","position"),
	CONSTRAINT "pos_order_line_modifiers_amounts" CHECK ("pos_order_line_modifiers"."standard_price" >= 0 and "pos_order_line_modifiers"."unit_price" >= 0)
);
--> statement-breakpoint
CREATE TABLE "pos_order_lines" (
	"tenant_id" uuid NOT NULL,
	"id" uuid NOT NULL,
	"order_id" uuid NOT NULL,
	"sku_id" uuid NOT NULL,
	"quantity" integer NOT NULL,
	"tax_class_id" uuid NOT NULL,
	"standard_price" bigint NOT NULL,
	"unit_price" bigint NOT NULL,
	"price_row_id" uuid,
	"price_data_version" bigint NOT NULL,
	"net" bigint NOT NULL,
	"note" text,
	"service_time" timestamp with time zone,
	"posted_by" uuid NOT NULL,
	"posted_at" timestamp with time zone NOT NULL,
	CONSTRAINT "pos_order_lines_tenant_id_id_pk" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "pos_order_lines_quantity" CHECK ("pos_order_lines"."quantity" > 0),
	CONSTRAINT "pos_order_lines_amounts" CHECK ("pos_order_lines"."standard_price" >= 0 and "pos_order_lines"."unit_price" >= 0 and "pos_order_lines"."net" >= 0)
);
--> statement-breakpoint
CREATE TABLE "pos_orders" (
	"tenant_id" uuid NOT NULL,
	"id" uuid NOT NULL,
	"store_id" uuid NOT NULL,
	"terminal_id" uuid NOT NULL,
	"number" text NOT NULL,
	"customer_id" uuid,
	"order_group_id" uuid,
	"channel_id" uuid NOT NULL,
	"status" text DEFAULT 'open' NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"opened_by" uuid NOT NULL,
	"opened_at" timestamp with time zone NOT NULL,
	CONSTRAINT "pos_orders_tenant_id_id_pk" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "pos_orders_number_per_terminal" UNIQUE("tenant_id","terminal_id","number"),
	CONSTRAINT "pos_orders_status" CHECK ("pos_orders"."status" in ('open', 'paid', 'void')),
	CONSTRAINT "pos_orders_version" CHECK ("pos_orders"."version" >= 1)
);
--> statement-breakpoint
ALTER TABLE "pos_order_groups" ADD CONSTRAINT "pos_order_groups_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pos_order_groups" ADD CONSTRAINT "pos_order_groups_tenant_id_store_id_tenant_stores_tenant_id_id_fk" FOREIGN KEY ("tenant_id","store_id") REFERENCES "public"."tenant_stores"("tenant_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pos_order_groups" ADD CONSTRAINT "pos_order_groups_tenant_id_organiser_id_party_customers_tenant_id_party_id_fk" FOREIGN KEY ("tenant_id","organiser_id") REFERENCES "public"."party_customers"("tenant_id","party_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pos_order_line_modifiers" ADD CONSTRAINT "pos_order_line_modifiers_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pos_order_line_modifiers" ADD CONSTRAINT "pos_order_line_modifiers_tenant_id_line_id_pos_order_lines_tenant_id_id_fk" FOREIGN KEY ("tenant_id","line_id") REFERENCES "public"."pos_order_lines"("tenant_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pos_order_line_modifiers" ADD CONSTRAINT "pos_order_line_modifiers_tenant_id_choice_id_pos_modifier_choices_tenant_id_id_fk" FOREIGN KEY ("tenant_id","choice_id") REFERENCES "public"."pos_modifier_choices"("tenant_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pos_order_line_modifiers" ADD CONSTRAINT "pos_order_line_modifiers_tenant_id_sku_id_pos_skus_tenant_id_id_fk" FOREIGN KEY ("tenant_id","sku_id") REFERENCES "public"."pos_skus"("tenant_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pos_order_line_modifiers" ADD CONSTRAINT "pos_order_line_modifiers_tenant_id_tax_class_id_pos_tax_classes_tenant_id_id_fk" FOREIGN KEY ("tenant_id","tax_class_id") REFERENCES "public"."pos_tax_classes"("tenant_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pos_order_line_modifiers" ADD CONSTRAINT "pos_order_line_modifiers_tenant_id_price_row_id_pos_price_rows_tenant_id_id_fk" FOREIGN KEY ("tenant_id","price_row_id") REFERENCES "public"."pos_price_rows"("tenant_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pos_order_lines" ADD CONSTRAINT "pos_order_lines_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pos_order_lines" ADD CONSTRAINT "pos_order_lines_tenant_id_order_id_pos_orders_tenant_id_id_fk" FOREIGN KEY ("tenant_id","order_id") REFERENCES "public"."pos_orders"("tenant_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pos_order_lines" ADD CONSTRAINT "pos_order_lines_tenant_id_sku_id_pos_skus_tenant_id_id_fk" FOREIGN KEY ("tenant_id","sku_id") REFERENCES "public"."pos_skus"("tenant_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pos_order_lines" ADD CONSTRAINT "pos_order_lines_tenant_id_tax_class_id_pos_tax_classes_tenant_id_id_fk" FOREIGN KEY ("tenant_id","tax_class_id") REFERENCES "public"."pos_tax_classes"("tenant_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pos_order_lines" ADD CONSTRAINT "pos_order_lines_tenant_id_price_row_id_pos_price_rows_tenant_id_id_fk" FOREIGN KEY ("tenant_id","price_row_id") REFERENCES "public"."pos_price_rows"("tenant_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pos_order_lines" ADD CONSTRAINT "pos_order_lines_tenant_id_posted_by_party_staff_tenant_id_party_id_fk" FOREIGN KEY ("tenant_id","posted_by") REFERENCES "public"."party_staff"("tenant_id","party_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pos_orders" ADD CONSTRAINT "pos_orders_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pos_orders" ADD CONSTRAINT "pos_orders_tenant_id_store_id_tenant_stores_tenant_id_id_fk" FOREIGN KEY ("tenant_id","store_id") REFERENCES "public"."tenant_stores"("tenant_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pos_orders" ADD CONSTRAINT "pos_orders_tenant_id_terminal_id_tenant_terminals_tenant_id_id_fk" FOREIGN KEY ("tenant_id","terminal_id") REFERENCES "public"."tenant_terminals"("tenant_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pos_orders" ADD CONSTRAINT "pos_orders_tenant_id_customer_id_party_customers_tenant_id_party_id_fk" FOREIGN KEY ("tenant_id","customer_id") REFERENCES "public"."party_customers"("tenant_id","party_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pos_orders" ADD CONSTRAINT "pos_orders_tenant_id_order_group_id_pos_order_groups_tenant_id_id_fk" FOREIGN KEY ("tenant_id","order_group_id") REFERENCES "public"."pos_order_groups"("tenant_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pos_orders" ADD CONSTRAINT "pos_orders_tenant_id_channel_id_pos_channels_tenant_id_id_fk" FOREIGN KEY ("tenant_id","channel_id") REFERENCES "public"."pos_channels"("tenant_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pos_orders" ADD CONSTRAINT "pos_orders_tenant_id_opened_by_party_staff_tenant_id_party_id_fk" FOREIGN KEY ("tenant_id","opened_by") REFERENCES "public"."party_staff"("tenant_id","party_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "pos_order_groups_tenant_id_store_id_index" ON "pos_order_groups" USING btree ("tenant_id","store_id");--> statement-breakpoint
CREATE INDEX "pos_order_lines_tenant_id_order_id_index" ON "pos_order_lines" USING btree ("tenant_id","order_id");--> statement-breakpoint
CREATE INDEX "pos_orders_tenant_id_store_id_status_index" ON "pos_orders" USING btree ("tenant_id","store_id","status");--> statement-breakpoint
CREATE INDEX "pos_orders_tenant_id_order_group_id_index" ON "pos_orders" USING btree ("tenant_id","order_group_id");--> statement-breakpoint
DO $$
DECLARE
  name text;
BEGIN
  FOREACH name IN ARRAY ARRAY['pos_order_groups', 'pos_orders', 'pos_order_lines', 'pos_order_line_modifiers'] LOOP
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
  FOREACH name IN ARRAY ARRAY['pos_order_groups', 'pos_orders'] LOOP
    EXECUTE format(
      'CREATE POLICY store_scope ON %I AS RESTRICTIVE
        USING (
          (SELECT nullif(current_setting(''app.store_ids'', true), '''')) IS NULL
          OR store_id = ANY ((SELECT current_setting(''app.store_ids'', true))::uuid[])
        )',
      name
    );
  END LOOP;
END $$;--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON "pos_order_groups", "pos_orders", "pos_order_lines" TO elise_app;--> statement-breakpoint
-- A line's modifier choices keep the prices they were sold at.
GRANT SELECT, INSERT ON "pos_order_line_modifiers" TO elise_app;