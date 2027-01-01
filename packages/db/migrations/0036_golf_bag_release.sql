ALTER TABLE "golf_bag_drops" ADD COLUMN "released_by" uuid;--> statement-breakpoint
ALTER TABLE "golf_bag_drops" ADD COLUMN "released_clubs" integer;--> statement-breakpoint
ALTER TABLE "golf_bag_drops" ADD CONSTRAINT "golf_bag_drops_tenant_id_released_by_party_staff_tenant_id_party_id_fk" FOREIGN KEY ("tenant_id","released_by") REFERENCES "public"."party_staff"("tenant_id","party_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "golf_bag_drops" ADD CONSTRAINT "golf_bag_drops_released_clubs" CHECK ("golf_bag_drops"."released_clubs" between 1 and 99);--> statement-breakpoint
ALTER TABLE "golf_bag_drops" ADD CONSTRAINT "golf_bag_drops_release" CHECK (("golf_bag_drops"."released_at" is null) = ("golf_bag_drops"."released_by" is null) and ("golf_bag_drops"."released_at" is null) = ("golf_bag_drops"."released_clubs" is null));--> statement-breakpoint
GRANT UPDATE ("released_at", "released_by", "released_clubs") ON "golf_bag_drops" TO elise_app;
--> statement-breakpoint
GRANT SELECT ("tenant_id", "bag_tag", "released_at") ON "golf_bag_drops" TO elise_platform;
