ALTER TABLE "pos_order_lines" ADD COLUMN "bundle_id" uuid;--> statement-breakpoint
ALTER TABLE "pos_order_lines" ADD COLUMN "bundle_sku_id" uuid;--> statement-breakpoint
ALTER TABLE "pos_order_lines" ADD COLUMN "bundle_all_or_nothing" boolean;--> statement-breakpoint
ALTER TABLE "pos_order_lines" ADD COLUMN "bundle_pricing" text;--> statement-breakpoint
ALTER TABLE "pos_order_lines" ADD CONSTRAINT "pos_order_lines_tenant_id_bundle_sku_id_pos_bundles_tenant_id_sku_id_fk" FOREIGN KEY ("tenant_id","bundle_sku_id") REFERENCES "public"."pos_bundles"("tenant_id","sku_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "pos_order_lines_tenant_id_bundle_id_index" ON "pos_order_lines" USING btree ("tenant_id","bundle_id");--> statement-breakpoint
ALTER TABLE "pos_order_lines" ADD CONSTRAINT "pos_order_lines_bundle" CHECK (num_nulls("pos_order_lines"."bundle_id", "pos_order_lines"."bundle_sku_id", "pos_order_lines"."bundle_all_or_nothing", "pos_order_lines"."bundle_pricing") in (0, 4));