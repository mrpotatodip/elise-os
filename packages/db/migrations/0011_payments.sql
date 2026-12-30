CREATE TABLE "pos_allocations" (
	"tenant_id" uuid NOT NULL,
	"payment_id" uuid NOT NULL,
	"order_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"amount" bigint NOT NULL,
	CONSTRAINT "pos_allocations_tenant_id_payment_id_order_id_kind_pk" PRIMARY KEY("tenant_id","payment_id","order_id","kind"),
	CONSTRAINT "pos_allocations_kind" CHECK ("pos_allocations"."kind" in ('charge', 'tip')),
	CONSTRAINT "pos_allocations_amount" CHECK ("pos_allocations"."amount" > 0)
);
--> statement-breakpoint
CREATE TABLE "pos_payments" (
	"tenant_id" uuid NOT NULL,
	"id" uuid NOT NULL,
	"store_id" uuid NOT NULL,
	"terminal_id" uuid NOT NULL,
	"shift_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"tender_type_id" uuid NOT NULL,
	"amount" bigint NOT NULL,
	"tendered" bigint,
	"change" bigint,
	"reference" text,
	"reason" text,
	"payee_category" text,
	"entered_by" uuid NOT NULL,
	"occurred_at" timestamp with time zone NOT NULL,
	CONSTRAINT "pos_payments_tenant_id_id_pk" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "pos_payments_kind" CHECK ("pos_payments"."kind" in ('sale', 'paid_in', 'payout')),
	CONSTRAINT "pos_payments_direction" CHECK (case when "pos_payments"."kind" = 'payout' then "pos_payments"."amount" < 0 else "pos_payments"."amount" > 0 end),
	CONSTRAINT "pos_payments_fields" CHECK (case when "pos_payments"."kind" = 'sale'
        then num_nulls("pos_payments"."tendered", "pos_payments"."change") = 0 and "pos_payments"."change" >= 0
          and "pos_payments"."tendered" - "pos_payments"."change" = "pos_payments"."amount"
          and num_nulls("pos_payments"."reason", "pos_payments"."payee_category") = 2
        else num_nulls("pos_payments"."tendered", "pos_payments"."change") = 2
          and num_nulls("pos_payments"."reason", "pos_payments"."payee_category") = 0
      end)
);
--> statement-breakpoint
CREATE TABLE "pos_tender_types" (
	"tenant_id" uuid NOT NULL,
	"id" uuid NOT NULL,
	"key" text NOT NULL,
	"name" text NOT NULL,
	"kind" text NOT NULL,
	"opens_drawer" boolean NOT NULL,
	"needs_reference" boolean NOT NULL,
	"gives_change" boolean NOT NULL,
	"takes_tips" boolean NOT NULL,
	CONSTRAINT "pos_tender_types_tenant_id_id_pk" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "pos_tender_types_tenantId_key_unique" UNIQUE("tenant_id","key"),
	CONSTRAINT "pos_tender_types_kind" CHECK ("pos_tender_types"."kind" in ('cash', 'card', 'e_wallet', 'bank', 'custom'))
);
--> statement-breakpoint
ALTER TABLE "pos_allocations" ADD CONSTRAINT "pos_allocations_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pos_allocations" ADD CONSTRAINT "pos_allocations_tenant_id_payment_id_pos_payments_tenant_id_id_fk" FOREIGN KEY ("tenant_id","payment_id") REFERENCES "public"."pos_payments"("tenant_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pos_allocations" ADD CONSTRAINT "pos_allocations_tenant_id_order_id_pos_orders_tenant_id_id_fk" FOREIGN KEY ("tenant_id","order_id") REFERENCES "public"."pos_orders"("tenant_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pos_payments" ADD CONSTRAINT "pos_payments_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pos_payments" ADD CONSTRAINT "pos_payments_tenant_id_store_id_tenant_stores_tenant_id_id_fk" FOREIGN KEY ("tenant_id","store_id") REFERENCES "public"."tenant_stores"("tenant_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pos_payments" ADD CONSTRAINT "pos_payments_tenant_id_terminal_id_tenant_terminals_tenant_id_id_fk" FOREIGN KEY ("tenant_id","terminal_id") REFERENCES "public"."tenant_terminals"("tenant_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pos_payments" ADD CONSTRAINT "pos_payments_tenant_id_shift_id_pos_shifts_tenant_id_id_fk" FOREIGN KEY ("tenant_id","shift_id") REFERENCES "public"."pos_shifts"("tenant_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pos_payments" ADD CONSTRAINT "pos_payments_tenant_id_tender_type_id_pos_tender_types_tenant_id_id_fk" FOREIGN KEY ("tenant_id","tender_type_id") REFERENCES "public"."pos_tender_types"("tenant_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pos_payments" ADD CONSTRAINT "pos_payments_tenant_id_entered_by_party_staff_tenant_id_party_id_fk" FOREIGN KEY ("tenant_id","entered_by") REFERENCES "public"."party_staff"("tenant_id","party_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pos_tender_types" ADD CONSTRAINT "pos_tender_types_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "pos_allocations_tenant_id_order_id_index" ON "pos_allocations" USING btree ("tenant_id","order_id");--> statement-breakpoint
CREATE INDEX "pos_payments_tenant_id_shift_id_index" ON "pos_payments" USING btree ("tenant_id","shift_id");--> statement-breakpoint
DO $$
DECLARE
  name text;
BEGIN
  FOREACH name IN ARRAY ARRAY['pos_tender_types', 'pos_payments', 'pos_allocations'] LOOP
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
CREATE POLICY "store_scope" ON "pos_payments" AS RESTRICTIVE
  USING (
    (SELECT nullif(current_setting('app.store_ids', true), '')) IS NULL
    OR "store_id" = ANY ((SELECT current_setting('app.store_ids', true))::uuid[])
  );
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON "pos_tender_types" TO elise_app;--> statement-breakpoint
-- A payment and its allocations are money records: a correction is a new row.
GRANT SELECT, INSERT ON "pos_payments", "pos_allocations" TO elise_app;