ALTER TABLE "pos_order_lines" DROP CONSTRAINT "pos_order_lines_quantity";--> statement-breakpoint
ALTER TABLE "pos_order_lines" ADD COLUMN "requested_order_id" uuid;--> statement-breakpoint
-- Forced row-level security would hide every row from the owner's update.
ALTER TABLE "pos_order_lines" NO FORCE ROW LEVEL SECURITY;--> statement-breakpoint
UPDATE "pos_order_lines" SET "requested_order_id" = "order_id";--> statement-breakpoint
ALTER TABLE "pos_order_lines" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "pos_order_lines" ALTER COLUMN "requested_order_id" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "pos_order_lines" ADD COLUMN "split_from_line_id" uuid;--> statement-breakpoint
ALTER TABLE "pos_order_lines" ADD COLUMN "status" text DEFAULT 'active' NOT NULL;--> statement-breakpoint
ALTER TABLE "pos_order_lines" ADD COLUMN "void_reason" text;--> statement-breakpoint
ALTER TABLE "pos_order_lines" ADD COLUMN "voided_by" uuid;--> statement-breakpoint
ALTER TABLE "pos_order_lines" ADD COLUMN "voided_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "pos_orders" ADD COLUMN "linked_order_id" uuid;--> statement-breakpoint
ALTER TABLE "pos_orders" ADD COLUMN "voided_by" uuid;--> statement-breakpoint
ALTER TABLE "pos_orders" ADD COLUMN "voided_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "pos_order_lines" ADD CONSTRAINT "pos_order_lines_tenant_id_requested_order_id_pos_orders_tenant_id_id_fk" FOREIGN KEY ("tenant_id","requested_order_id") REFERENCES "public"."pos_orders"("tenant_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pos_order_lines" ADD CONSTRAINT "pos_order_lines_tenant_id_split_from_line_id_pos_order_lines_tenant_id_id_fk" FOREIGN KEY ("tenant_id","split_from_line_id") REFERENCES "public"."pos_order_lines"("tenant_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pos_order_lines" ADD CONSTRAINT "pos_order_lines_tenant_id_voided_by_party_staff_tenant_id_party_id_fk" FOREIGN KEY ("tenant_id","voided_by") REFERENCES "public"."party_staff"("tenant_id","party_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pos_orders" ADD CONSTRAINT "pos_orders_tenant_id_linked_order_id_pos_orders_tenant_id_id_fk" FOREIGN KEY ("tenant_id","linked_order_id") REFERENCES "public"."pos_orders"("tenant_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pos_orders" ADD CONSTRAINT "pos_orders_tenant_id_voided_by_party_staff_tenant_id_party_id_fk" FOREIGN KEY ("tenant_id","voided_by") REFERENCES "public"."party_staff"("tenant_id","party_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "pos_orders_tenant_id_linked_order_id_index" ON "pos_orders" USING btree ("tenant_id","linked_order_id");--> statement-breakpoint
ALTER TABLE "pos_order_lines" ADD CONSTRAINT "pos_order_lines_status" CHECK ("pos_order_lines"."status" in ('active', 'void'));--> statement-breakpoint
ALTER TABLE "pos_order_lines" ADD CONSTRAINT "pos_order_lines_void" CHECK (num_nulls("pos_order_lines"."void_reason", "pos_order_lines"."voided_by", "pos_order_lines"."voided_at") = case "pos_order_lines"."status" when 'void' then 0 else 3 end);--> statement-breakpoint
ALTER TABLE "pos_order_lines" ADD CONSTRAINT "pos_order_lines_quantity" CHECK ("pos_order_lines"."quantity" > 0 or ("pos_order_lines"."quantity" = 0 and "pos_order_lines"."split_from_line_id" is not null));--> statement-breakpoint
-- No payment exists yet. The migration that adds allocations replaces this
-- function, so that an order with any allocation answers true.
CREATE FUNCTION pos_order_has_allocation(tenant uuid, order_id uuid) RETURNS boolean
  LANGUAGE sql STABLE SET search_path = pg_catalog, public AS $$ SELECT false $$;--> statement-breakpoint
CREATE FUNCTION pos_keep_closed_order_lines() RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pos_orders
    WHERE tenant_id = OLD.tenant_id AND id IN (OLD.order_id, NEW.order_id) AND status <> 'open'
  ) THEN
    RAISE EXCEPTION 'A line of a paid or void order never changes' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;--> statement-breakpoint
CREATE TRIGGER "keep_closed_order_lines" BEFORE UPDATE ON "pos_order_lines" FOR EACH ROW EXECUTE FUNCTION pos_keep_closed_order_lines();