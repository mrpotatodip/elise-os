ALTER TABLE "golf_bag_drops" ADD COLUMN "passport_order_id" uuid;--> statement-breakpoint
ALTER TABLE "golf_bag_drops" ADD CONSTRAINT "golf_bag_drops_tenant_id_passport_order_id_golf_passports_tenant_id_order_id_fk" FOREIGN KEY ("tenant_id","passport_order_id") REFERENCES "public"."golf_passports"("tenant_id","order_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "golf_bag_drops" ADD CONSTRAINT "golf_bag_drops_passport" UNIQUE("tenant_id","passport_order_id");--> statement-breakpoint
-- Only which passport took a bag changes: its tag and count are as dropped.
GRANT UPDATE ("passport_order_id") ON "golf_bag_drops" TO elise_app;
