CREATE TABLE "golf_locker_keys" (
	"tenant_id" uuid NOT NULL,
	"id" uuid NOT NULL,
	"order_id" uuid NOT NULL,
	"key_number" text NOT NULL,
	"status" text DEFAULT 'out' NOT NULL,
	"issued_by" uuid NOT NULL,
	"issued_at" timestamp with time zone NOT NULL,
	"closed_by" uuid,
	"closed_at" timestamp with time zone,
	CONSTRAINT "golf_locker_keys_tenant_id_id_pk" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "golf_locker_keys_status" CHECK ("golf_locker_keys"."status" in ('out', 'returned', 'lost'))
);
--> statement-breakpoint
CREATE TABLE "golf_sku_charge_types" (
	"tenant_id" uuid NOT NULL,
	"sku_id" uuid NOT NULL,
	"charge_type" text,
	CONSTRAINT "golf_sku_charge_types_tenant_id_sku_id_pk" PRIMARY KEY("tenant_id","sku_id"),
	CONSTRAINT "golf_sku_charge_types_type" CHECK ("golf_sku_charge_types"."charge_type" in ('lost_key'))
);
--> statement-breakpoint
ALTER TABLE "golf_locker_keys" ADD CONSTRAINT "golf_locker_keys_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "golf_locker_keys" ADD CONSTRAINT "golf_locker_keys_tenant_id_order_id_golf_passports_tenant_id_order_id_fk" FOREIGN KEY ("tenant_id","order_id") REFERENCES "public"."golf_passports"("tenant_id","order_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "golf_locker_keys" ADD CONSTRAINT "golf_locker_keys_tenant_id_issued_by_party_staff_tenant_id_party_id_fk" FOREIGN KEY ("tenant_id","issued_by") REFERENCES "public"."party_staff"("tenant_id","party_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "golf_locker_keys" ADD CONSTRAINT "golf_locker_keys_tenant_id_closed_by_party_staff_tenant_id_party_id_fk" FOREIGN KEY ("tenant_id","closed_by") REFERENCES "public"."party_staff"("tenant_id","party_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "golf_sku_charge_types" ADD CONSTRAINT "golf_sku_charge_types_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "golf_sku_charge_types" ADD CONSTRAINT "golf_sku_charge_types_tenant_id_sku_id_pos_skus_tenant_id_id_fk" FOREIGN KEY ("tenant_id","sku_id") REFERENCES "public"."pos_skus"("tenant_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "golf_locker_keys_order" ON "golf_locker_keys" USING btree ("tenant_id","order_id");--> statement-breakpoint
CREATE UNIQUE INDEX "golf_locker_keys_out" ON "golf_locker_keys" USING btree ("tenant_id","order_id") WHERE "golf_locker_keys"."status" = 'out';--> statement-breakpoint
CREATE UNIQUE INDEX "golf_sku_charge_types_lost_key" ON "golf_sku_charge_types" USING btree ("tenant_id") WHERE "golf_sku_charge_types"."charge_type" = 'lost_key';--> statement-breakpoint
DO $$
DECLARE
  name text;
BEGIN
  FOREACH name IN ARRAY ARRAY['golf_locker_keys', 'golf_sku_charge_types'] LOOP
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
GRANT SELECT, INSERT, UPDATE ON "golf_locker_keys", "golf_sku_charge_types" TO elise_app;
