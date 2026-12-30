CREATE TABLE "golf_round_lines" (
	"tenant_id" uuid NOT NULL,
	"line_id" uuid NOT NULL,
	"order_id" uuid NOT NULL,
	"charge_type" text NOT NULL,
	CONSTRAINT "golf_round_lines_tenant_id_line_id_pk" PRIMARY KEY("tenant_id","line_id"),
	CONSTRAINT "golf_round_lines_type" CHECK ("golf_round_lines"."charge_type" in ('green', 'cart', 'users', 'caddie', 'insurance', 'environmental'))
);
--> statement-breakpoint
ALTER TABLE "golf_sku_charge_types" DROP CONSTRAINT "golf_sku_charge_types_type";--> statement-breakpoint
ALTER TABLE "golf_round_lines" ADD CONSTRAINT "golf_round_lines_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "golf_round_lines" ADD CONSTRAINT "golf_round_lines_tenant_id_line_id_pos_order_lines_tenant_id_id_fk" FOREIGN KEY ("tenant_id","line_id") REFERENCES "public"."pos_order_lines"("tenant_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "golf_round_lines" ADD CONSTRAINT "golf_round_lines_tenant_id_order_id_golf_rounds_tenant_id_order_id_fk" FOREIGN KEY ("tenant_id","order_id") REFERENCES "public"."golf_rounds"("tenant_id","order_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "golf_round_lines_round" ON "golf_round_lines" USING btree ("tenant_id","order_id");--> statement-breakpoint
ALTER TABLE "golf_sku_charge_types" ADD CONSTRAINT "golf_sku_charge_types_type" CHECK ("golf_sku_charge_types"."charge_type" in ('green', 'cart', 'users', 'caddie', 'insurance', 'environmental', 'lost_key'));--> statement-breakpoint
ALTER TABLE "golf_round_lines" OWNER TO elise_owner;--> statement-breakpoint
ALTER TABLE "golf_round_lines" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "golf_round_lines" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY tenant_isolation ON "golf_round_lines"
  USING (tenant_id = (SELECT nullif(current_setting('app.tenant_id', true), ''))::uuid)
  WITH CHECK (tenant_id = (SELECT nullif(current_setting('app.tenant_id', true), ''))::uuid);--> statement-breakpoint
GRANT SELECT, INSERT ON "golf_round_lines" TO elise_app;--> statement-breakpoint
GRANT UPDATE ("holes") ON "golf_rounds" TO elise_app;