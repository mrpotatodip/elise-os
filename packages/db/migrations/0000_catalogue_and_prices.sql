CREATE TABLE "party_customer_groups" (
	"tenant_id" uuid NOT NULL,
	"id" uuid NOT NULL,
	"key" text NOT NULL,
	"name" text NOT NULL,
	CONSTRAINT "party_customer_groups_tenant_id_id_pk" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "party_customer_groups_tenantId_key_unique" UNIQUE("tenant_id","key")
);
--> statement-breakpoint
CREATE TABLE "pos_bundle_components" (
	"tenant_id" uuid NOT NULL,
	"bundle_sku_id" uuid NOT NULL,
	"position" integer NOT NULL,
	"sku_id" uuid NOT NULL,
	"quantity" integer NOT NULL,
	"pricing" text NOT NULL,
	CONSTRAINT "pos_bundle_components_tenant_id_bundle_sku_id_position_pk" PRIMARY KEY("tenant_id","bundle_sku_id","position"),
	CONSTRAINT "pos_bundle_components_quantity" CHECK ("pos_bundle_components"."quantity" > 0),
	CONSTRAINT "pos_bundle_components_pricing" CHECK ("pos_bundle_components"."pricing" in ('fixed', 'share'))
);
--> statement-breakpoint
CREATE TABLE "pos_bundles" (
	"tenant_id" uuid NOT NULL,
	"sku_id" uuid NOT NULL,
	"all_or_nothing" boolean DEFAULT false NOT NULL,
	CONSTRAINT "pos_bundles_tenant_id_sku_id_pk" PRIMARY KEY("tenant_id","sku_id")
);
--> statement-breakpoint
CREATE TABLE "pos_categories" (
	"tenant_id" uuid NOT NULL,
	"id" uuid NOT NULL,
	"name" text NOT NULL,
	"archived" boolean DEFAULT false NOT NULL,
	CONSTRAINT "pos_categories_tenant_id_id_pk" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "pos_categories_tenantId_name_unique" UNIQUE("tenant_id","name")
);
--> statement-breakpoint
CREATE TABLE "pos_channels" (
	"tenant_id" uuid NOT NULL,
	"id" uuid NOT NULL,
	"key" text NOT NULL,
	"name" text NOT NULL,
	CONSTRAINT "pos_channels_tenant_id_id_pk" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "pos_channels_tenantId_key_unique" UNIQUE("tenant_id","key")
);
--> statement-breakpoint
CREATE TABLE "pos_modifier_choices" (
	"tenant_id" uuid NOT NULL,
	"id" uuid NOT NULL,
	"modifier_group_id" uuid NOT NULL,
	"sku_id" uuid NOT NULL,
	"position" integer NOT NULL,
	"archived" boolean DEFAULT false NOT NULL,
	CONSTRAINT "pos_modifier_choices_tenant_id_id_pk" PRIMARY KEY("tenant_id","id")
);
--> statement-breakpoint
CREATE TABLE "pos_modifier_groups" (
	"tenant_id" uuid NOT NULL,
	"id" uuid NOT NULL,
	"name" text NOT NULL,
	"required" boolean DEFAULT false NOT NULL,
	"min_picks" integer DEFAULT 0 NOT NULL,
	"max_picks" integer DEFAULT 1 NOT NULL,
	"archived" boolean DEFAULT false NOT NULL,
	CONSTRAINT "pos_modifier_groups_tenant_id_id_pk" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "pos_modifier_groups_picks" CHECK ("pos_modifier_groups"."min_picks" >= 0 and "pos_modifier_groups"."max_picks" >= "pos_modifier_groups"."min_picks")
);
--> statement-breakpoint
CREATE TABLE "pos_price_lists" (
	"tenant_id" uuid NOT NULL,
	"id" uuid NOT NULL,
	"name" text NOT NULL,
	"standard" boolean DEFAULT false NOT NULL,
	"priority" integer NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"archived" boolean DEFAULT false NOT NULL,
	"valid_from" date,
	"valid_to" date,
	"days" text[] NOT NULL,
	"window_start" integer,
	"window_end" integer,
	"store_ids" uuid[],
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "pos_price_lists_tenant_id_id_pk" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "pos_price_lists_days" CHECK ("pos_price_lists"."days" <@ array['mon','tue','wed','thu','fri','sat','sun','holiday']::text[]),
	CONSTRAINT "pos_price_lists_window" CHECK (("pos_price_lists"."window_start" is null and "pos_price_lists"."window_end" is null) or ("pos_price_lists"."window_start" between 0 and 1439 and "pos_price_lists"."window_end" between 0 and 1439 and "pos_price_lists"."window_start" <> "pos_price_lists"."window_end")),
	CONSTRAINT "pos_price_lists_dates" CHECK ("pos_price_lists"."valid_from" is null or "pos_price_lists"."valid_to" is null or "pos_price_lists"."valid_from" <= "pos_price_lists"."valid_to"),
	CONSTRAINT "pos_price_lists_stores" CHECK ("pos_price_lists"."store_ids" is null or cardinality("pos_price_lists"."store_ids") > 0),
	CONSTRAINT "pos_price_lists_standard" CHECK (("pos_price_lists"."standard" and "pos_price_lists"."priority" = 0 and "pos_price_lists"."active" and not "pos_price_lists"."archived" and "pos_price_lists"."valid_from" is null and "pos_price_lists"."valid_to" is null and "pos_price_lists"."window_start" is null and "pos_price_lists"."store_ids" is null and "pos_price_lists"."days" @> array['mon','tue','wed','thu','fri','sat','sun','holiday']::text[]) or (not "pos_price_lists"."standard" and "pos_price_lists"."priority" >= 1))
);
--> statement-breakpoint
CREATE TABLE "pos_price_rows" (
	"tenant_id" uuid NOT NULL,
	"id" uuid NOT NULL,
	"price_list_id" uuid NOT NULL,
	"sku_id" uuid NOT NULL,
	"price" bigint NOT NULL,
	"effective_from" date NOT NULL,
	"customer_group_id" uuid,
	"channel_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "pos_price_rows_tenant_id_id_pk" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "pos_price_rows_one_per_start" UNIQUE NULLS NOT DISTINCT("tenant_id","price_list_id","sku_id","customer_group_id","channel_id","effective_from"),
	CONSTRAINT "pos_price_rows_price" CHECK ("pos_price_rows"."price" >= 0)
);
--> statement-breakpoint
CREATE TABLE "pos_product_modifier_groups" (
	"tenant_id" uuid NOT NULL,
	"product_id" uuid NOT NULL,
	"modifier_group_id" uuid NOT NULL,
	"position" integer NOT NULL,
	"archived" boolean DEFAULT false NOT NULL,
	CONSTRAINT "pos_product_modifier_groups_tenant_id_product_id_modifier_group_id_pk" PRIMARY KEY("tenant_id","product_id","modifier_group_id")
);
--> statement-breakpoint
CREATE TABLE "pos_products" (
	"tenant_id" uuid NOT NULL,
	"id" uuid NOT NULL,
	"category_id" uuid NOT NULL,
	"name" text NOT NULL,
	"archived" boolean DEFAULT false NOT NULL,
	CONSTRAINT "pos_products_tenant_id_id_pk" PRIMARY KEY("tenant_id","id")
);
--> statement-breakpoint
CREATE TABLE "pos_settings" (
	"tenant_id" uuid PRIMARY KEY NOT NULL,
	"prices_include_tax" boolean DEFAULT true NOT NULL,
	"price_data_version" bigint DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "pos_skus" (
	"tenant_id" uuid NOT NULL,
	"id" uuid NOT NULL,
	"product_id" uuid NOT NULL,
	"code" text NOT NULL,
	"variant" text DEFAULT '' NOT NULL,
	"barcode" text,
	"tax_class_id" uuid NOT NULL,
	"unit_cost" bigint,
	"discountable" boolean DEFAULT true NOT NULL,
	"sold_alone" boolean DEFAULT true NOT NULL,
	"open_price" boolean DEFAULT false NOT NULL,
	"archived" boolean DEFAULT false NOT NULL,
	CONSTRAINT "pos_skus_tenant_id_id_pk" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "pos_skus_tenantId_code_unique" UNIQUE("tenant_id","code"),
	CONSTRAINT "pos_skus_unit_cost" CHECK ("pos_skus"."unit_cost" is null or "pos_skus"."unit_cost" >= 0)
);
--> statement-breakpoint
CREATE TABLE "pos_tax_classes" (
	"tenant_id" uuid NOT NULL,
	"id" uuid NOT NULL,
	"key" text NOT NULL,
	"name" text NOT NULL,
	CONSTRAINT "pos_tax_classes_tenant_id_id_pk" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "pos_tax_classes_tenantId_key_unique" UNIQUE("tenant_id","key")
);
--> statement-breakpoint
CREATE TABLE "tenant_store_holidays" (
	"tenant_id" uuid NOT NULL,
	"store_id" uuid NOT NULL,
	"date" date NOT NULL,
	"name" text NOT NULL,
	"archived" boolean DEFAULT false NOT NULL,
	CONSTRAINT "tenant_store_holidays_tenant_id_store_id_date_pk" PRIMARY KEY("tenant_id","store_id","date")
);
--> statement-breakpoint
CREATE TABLE "tenant_stores" (
	"tenant_id" uuid NOT NULL,
	"id" uuid NOT NULL,
	"name" text NOT NULL,
	"timezone" text NOT NULL,
	"day_cutoff_minutes" integer DEFAULT 0 NOT NULL,
	"archived" boolean DEFAULT false NOT NULL,
	CONSTRAINT "tenant_stores_tenant_id_id_pk" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "tenant_stores_day_cutoff" CHECK ("tenant_stores"."day_cutoff_minutes" between 0 and 1439)
);
--> statement-breakpoint
CREATE TABLE "tenants" (
	"id" uuid PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"currency" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "party_customer_groups" ADD CONSTRAINT "party_customer_groups_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pos_bundle_components" ADD CONSTRAINT "pos_bundle_components_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pos_bundle_components" ADD CONSTRAINT "pos_bundle_components_tenant_id_bundle_sku_id_pos_bundles_tenant_id_sku_id_fk" FOREIGN KEY ("tenant_id","bundle_sku_id") REFERENCES "public"."pos_bundles"("tenant_id","sku_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pos_bundle_components" ADD CONSTRAINT "pos_bundle_components_tenant_id_sku_id_pos_skus_tenant_id_id_fk" FOREIGN KEY ("tenant_id","sku_id") REFERENCES "public"."pos_skus"("tenant_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pos_bundles" ADD CONSTRAINT "pos_bundles_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pos_bundles" ADD CONSTRAINT "pos_bundles_tenant_id_sku_id_pos_skus_tenant_id_id_fk" FOREIGN KEY ("tenant_id","sku_id") REFERENCES "public"."pos_skus"("tenant_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pos_categories" ADD CONSTRAINT "pos_categories_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pos_channels" ADD CONSTRAINT "pos_channels_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pos_modifier_choices" ADD CONSTRAINT "pos_modifier_choices_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pos_modifier_choices" ADD CONSTRAINT "pos_modifier_choices_tenant_id_modifier_group_id_pos_modifier_groups_tenant_id_id_fk" FOREIGN KEY ("tenant_id","modifier_group_id") REFERENCES "public"."pos_modifier_groups"("tenant_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pos_modifier_choices" ADD CONSTRAINT "pos_modifier_choices_tenant_id_sku_id_pos_skus_tenant_id_id_fk" FOREIGN KEY ("tenant_id","sku_id") REFERENCES "public"."pos_skus"("tenant_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pos_modifier_groups" ADD CONSTRAINT "pos_modifier_groups_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pos_price_lists" ADD CONSTRAINT "pos_price_lists_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pos_price_rows" ADD CONSTRAINT "pos_price_rows_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pos_price_rows" ADD CONSTRAINT "pos_price_rows_tenant_id_price_list_id_pos_price_lists_tenant_id_id_fk" FOREIGN KEY ("tenant_id","price_list_id") REFERENCES "public"."pos_price_lists"("tenant_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pos_price_rows" ADD CONSTRAINT "pos_price_rows_tenant_id_sku_id_pos_skus_tenant_id_id_fk" FOREIGN KEY ("tenant_id","sku_id") REFERENCES "public"."pos_skus"("tenant_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pos_price_rows" ADD CONSTRAINT "pos_price_rows_tenant_id_customer_group_id_party_customer_groups_tenant_id_id_fk" FOREIGN KEY ("tenant_id","customer_group_id") REFERENCES "public"."party_customer_groups"("tenant_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pos_price_rows" ADD CONSTRAINT "pos_price_rows_tenant_id_channel_id_pos_channels_tenant_id_id_fk" FOREIGN KEY ("tenant_id","channel_id") REFERENCES "public"."pos_channels"("tenant_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pos_product_modifier_groups" ADD CONSTRAINT "pos_product_modifier_groups_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pos_product_modifier_groups" ADD CONSTRAINT "pos_product_modifier_groups_tenant_id_product_id_pos_products_tenant_id_id_fk" FOREIGN KEY ("tenant_id","product_id") REFERENCES "public"."pos_products"("tenant_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pos_product_modifier_groups" ADD CONSTRAINT "pos_product_modifier_groups_tenant_id_modifier_group_id_pos_modifier_groups_tenant_id_id_fk" FOREIGN KEY ("tenant_id","modifier_group_id") REFERENCES "public"."pos_modifier_groups"("tenant_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pos_products" ADD CONSTRAINT "pos_products_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pos_products" ADD CONSTRAINT "pos_products_tenant_id_category_id_pos_categories_tenant_id_id_fk" FOREIGN KEY ("tenant_id","category_id") REFERENCES "public"."pos_categories"("tenant_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pos_settings" ADD CONSTRAINT "pos_settings_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pos_skus" ADD CONSTRAINT "pos_skus_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pos_skus" ADD CONSTRAINT "pos_skus_tenant_id_product_id_pos_products_tenant_id_id_fk" FOREIGN KEY ("tenant_id","product_id") REFERENCES "public"."pos_products"("tenant_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pos_skus" ADD CONSTRAINT "pos_skus_tenant_id_tax_class_id_pos_tax_classes_tenant_id_id_fk" FOREIGN KEY ("tenant_id","tax_class_id") REFERENCES "public"."pos_tax_classes"("tenant_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pos_tax_classes" ADD CONSTRAINT "pos_tax_classes_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tenant_store_holidays" ADD CONSTRAINT "tenant_store_holidays_tenant_id_store_id_tenant_stores_tenant_id_id_fk" FOREIGN KEY ("tenant_id","store_id") REFERENCES "public"."tenant_stores"("tenant_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tenant_stores" ADD CONSTRAINT "tenant_stores_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "pos_modifier_choices_tenant_id_modifier_group_id_index" ON "pos_modifier_choices" USING btree ("tenant_id","modifier_group_id");--> statement-breakpoint
CREATE UNIQUE INDEX "pos_price_lists_one_standard" ON "pos_price_lists" USING btree ("tenant_id") WHERE "pos_price_lists"."standard";--> statement-breakpoint
CREATE INDEX "pos_price_rows_tenant_id_price_list_id_sku_id_index" ON "pos_price_rows" USING btree ("tenant_id","price_list_id","sku_id");--> statement-breakpoint
CREATE INDEX "pos_products_tenant_id_category_id_index" ON "pos_products" USING btree ("tenant_id","category_id");--> statement-breakpoint
CREATE UNIQUE INDEX "pos_skus_active_barcode" ON "pos_skus" USING btree ("tenant_id","barcode") WHERE "pos_skus"."barcode" is not null and not "pos_skus"."archived";--> statement-breakpoint
CREATE INDEX "pos_skus_tenant_id_product_id_index" ON "pos_skus" USING btree ("tenant_id","product_id");--> statement-breakpoint
-- elise_app serves every tenant request. It has no BYPASSRLS, owns no table and is never granted delete
-- (docs/design/multi-tenancy.md section 3).
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'elise_app') THEN
    CREATE ROLE elise_app NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
  END IF;
END $$;--> statement-breakpoint
GRANT USAGE ON SCHEMA public TO elise_app;--> statement-breakpoint
GRANT SELECT ON "tenants" TO elise_app;--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON
  "tenant_stores", "tenant_store_holidays", "party_customer_groups", "pos_settings", "pos_categories",
  "pos_tax_classes", "pos_channels", "pos_products", "pos_skus", "pos_modifier_groups", "pos_modifier_choices",
  "pos_product_modifier_groups", "pos_bundles", "pos_price_lists"
  TO elise_app;--> statement-breakpoint
-- A price row and a bundle's components are never edited (ADR 0009).
GRANT SELECT, INSERT ON "pos_price_rows", "pos_bundle_components" TO elise_app;--> statement-breakpoint
ALTER TABLE "tenants" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "tenants" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "tenants"
  USING ("id" = (SELECT nullif(current_setting('app.tenant_id', true), ''))::uuid)
  WITH CHECK ("id" = (SELECT nullif(current_setting('app.tenant_id', true), ''))::uuid);--> statement-breakpoint
DO $$
DECLARE
  name text;
BEGIN
  FOREACH name IN ARRAY ARRAY[
    'tenant_stores', 'tenant_store_holidays', 'party_customer_groups', 'pos_settings', 'pos_categories',
    'pos_tax_classes', 'pos_channels', 'pos_products', 'pos_skus', 'pos_modifier_groups', 'pos_modifier_choices',
    'pos_product_modifier_groups', 'pos_bundles', 'pos_bundle_components', 'pos_price_lists', 'pos_price_rows'
  ] LOOP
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
-- The store scope narrows a terminal's session to its store. Unset, it opens; the tenant policy still applies.
CREATE POLICY "store_scope" ON "tenant_stores" AS RESTRICTIVE
  USING (
    (SELECT nullif(current_setting('app.store_ids', true), '')) IS NULL
    OR "id" = ANY ((SELECT current_setting('app.store_ids', true))::uuid[])
  );--> statement-breakpoint
CREATE POLICY "store_scope" ON "tenant_store_holidays" AS RESTRICTIVE
  USING (
    (SELECT nullif(current_setting('app.store_ids', true), '')) IS NULL
    OR "store_id" = ANY ((SELECT current_setting('app.store_ids', true))::uuid[])
  );--> statement-breakpoint
-- Every change to the catalogue, prices or holidays bumps the tenant's price data version (ADR 0009).
CREATE FUNCTION pos_bump_price_data_version() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO pos_settings (tenant_id, price_data_version) VALUES (NEW.tenant_id, 1)
  ON CONFLICT (tenant_id) DO UPDATE SET price_data_version = pos_settings.price_data_version + 1;
  RETURN NULL;
END $$;--> statement-breakpoint
DO $$
DECLARE
  name text;
BEGIN
  FOREACH name IN ARRAY ARRAY[
    'tenant_store_holidays', 'pos_categories', 'pos_tax_classes', 'pos_channels', 'pos_products', 'pos_skus',
    'pos_modifier_groups', 'pos_modifier_choices', 'pos_product_modifier_groups', 'pos_bundles',
    'pos_bundle_components', 'pos_price_lists', 'pos_price_rows'
  ] LOOP
    EXECUTE format(
      'CREATE TRIGGER bump_price_data_version AFTER INSERT OR UPDATE ON %I
         FOR EACH ROW EXECUTE FUNCTION pos_bump_price_data_version()',
      name
    );
  END LOOP;
END $$;--> statement-breakpoint
CREATE FUNCTION pos_keep_sku_code() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.code IS DISTINCT FROM OLD.code THEN
    RAISE EXCEPTION 'A SKU code never changes' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;--> statement-breakpoint
CREATE TRIGGER keep_sku_code BEFORE UPDATE ON "pos_skus" FOR EACH ROW EXECUTE FUNCTION pos_keep_sku_code();--> statement-breakpoint
CREATE FUNCTION pos_check_price_list() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND NEW.standard IS DISTINCT FROM OLD.standard THEN
    RAISE EXCEPTION 'A price list never becomes or stops being the standard list' USING ERRCODE = 'check_violation';
  END IF;
  IF NEW.store_ids IS NOT NULL AND EXISTS (
    SELECT unnest(NEW.store_ids)
    EXCEPT
    SELECT id FROM tenant_stores WHERE tenant_id = NEW.tenant_id
  ) THEN
    RAISE EXCEPTION 'A price list names only stores of its tenant' USING ERRCODE = 'foreign_key_violation';
  END IF;
  RETURN NEW;
END $$;--> statement-breakpoint
CREATE TRIGGER check_price_list BEFORE INSERT OR UPDATE ON "pos_price_lists"
  FOR EACH ROW EXECUTE FUNCTION pos_check_price_list();