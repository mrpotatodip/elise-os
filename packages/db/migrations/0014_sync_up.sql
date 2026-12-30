CREATE TABLE "pos_store_credit_movements" (
	"tenant_id" uuid NOT NULL,
	"id" uuid NOT NULL,
	"store_credit_id" uuid NOT NULL,
	"payment_id" uuid,
	"kind" text NOT NULL,
	"amount" bigint NOT NULL,
	"occurred_at" timestamp with time zone NOT NULL,
	CONSTRAINT "pos_store_credit_movements_tenant_id_id_pk" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "pos_store_credit_movements_issue" CHECK ("pos_store_credit_movements"."kind" = 'issue' and "pos_store_credit_movements"."amount" > 0)
);
--> statement-breakpoint
CREATE TABLE "pos_store_credits" (
	"tenant_id" uuid NOT NULL,
	"id" uuid NOT NULL,
	"code" text NOT NULL,
	"holder_id" uuid,
	"source" text NOT NULL,
	"issued_at" timestamp with time zone NOT NULL,
	CONSTRAINT "pos_store_credits_tenant_id_id_pk" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "pos_store_credits_tenantId_code_unique" UNIQUE("tenant_id","code"),
	CONSTRAINT "pos_store_credits_source" CHECK ("pos_store_credits"."source" = 'overpayment')
);
--> statement-breakpoint
CREATE TABLE "pos_sync_actions" (
	"tenant_id" uuid NOT NULL,
	"command_id" uuid NOT NULL,
	"store_id" uuid NOT NULL,
	"terminal_id" uuid NOT NULL,
	"staff_id" uuid NOT NULL,
	"type" text NOT NULL,
	"command" jsonb NOT NULL,
	"occurred_at" timestamp with time zone NOT NULL,
	"received_at" timestamp with time zone NOT NULL,
	"outcome" text NOT NULL,
	"code" text,
	"flags" text[] NOT NULL,
	"resolved_by" uuid,
	"resolved_at" timestamp with time zone,
	"resolution_note" text,
	CONSTRAINT "pos_sync_actions_tenant_id_command_id_pk" PRIMARY KEY("tenant_id","command_id"),
	CONSTRAINT "pos_sync_actions_outcome" CHECK (("pos_sync_actions"."outcome" = 'refused') = ("pos_sync_actions"."code" is not null)),
	CONSTRAINT "pos_sync_actions_resolution" CHECK (num_nulls("pos_sync_actions"."resolved_by", "pos_sync_actions"."resolved_at", "pos_sync_actions"."resolution_note") in (0, 3))
);
--> statement-breakpoint
ALTER TABLE "pos_payments" DROP CONSTRAINT "pos_payments_kind";--> statement-breakpoint
ALTER TABLE "pos_payments" DROP CONSTRAINT "pos_payments_fields";--> statement-breakpoint
ALTER TABLE "tenant_terminals" ADD COLUMN "synced_price_version" bigint;--> statement-breakpoint
ALTER TABLE "pos_store_credit_movements" ADD CONSTRAINT "pos_store_credit_movements_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pos_store_credit_movements" ADD CONSTRAINT "pos_store_credit_movements_tenant_id_store_credit_id_pos_store_credits_tenant_id_id_fk" FOREIGN KEY ("tenant_id","store_credit_id") REFERENCES "public"."pos_store_credits"("tenant_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pos_store_credit_movements" ADD CONSTRAINT "pos_store_credit_movements_tenant_id_payment_id_pos_payments_tenant_id_id_fk" FOREIGN KEY ("tenant_id","payment_id") REFERENCES "public"."pos_payments"("tenant_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pos_store_credits" ADD CONSTRAINT "pos_store_credits_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pos_store_credits" ADD CONSTRAINT "pos_store_credits_tenant_id_holder_id_party_customers_tenant_id_party_id_fk" FOREIGN KEY ("tenant_id","holder_id") REFERENCES "public"."party_customers"("tenant_id","party_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pos_sync_actions" ADD CONSTRAINT "pos_sync_actions_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pos_sync_actions" ADD CONSTRAINT "pos_sync_actions_tenant_id_store_id_tenant_stores_tenant_id_id_fk" FOREIGN KEY ("tenant_id","store_id") REFERENCES "public"."tenant_stores"("tenant_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pos_sync_actions" ADD CONSTRAINT "pos_sync_actions_tenant_id_terminal_id_tenant_terminals_tenant_id_id_fk" FOREIGN KEY ("tenant_id","terminal_id") REFERENCES "public"."tenant_terminals"("tenant_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pos_sync_actions" ADD CONSTRAINT "pos_sync_actions_tenant_id_resolved_by_party_staff_tenant_id_party_id_fk" FOREIGN KEY ("tenant_id","resolved_by") REFERENCES "public"."party_staff"("tenant_id","party_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "pos_store_credit_movements_tenant_id_store_credit_id_index" ON "pos_store_credit_movements" USING btree ("tenant_id","store_credit_id");--> statement-breakpoint
CREATE INDEX "pos_store_credit_movements_tenant_id_payment_id_index" ON "pos_store_credit_movements" USING btree ("tenant_id","payment_id");--> statement-breakpoint
CREATE INDEX "pos_sync_actions_open" ON "pos_sync_actions" USING btree ("tenant_id","store_id") WHERE "pos_sync_actions"."resolved_at" is null and ("pos_sync_actions"."outcome" = 'refused' or cardinality("pos_sync_actions"."flags") > 0);--> statement-breakpoint
ALTER TABLE "pos_payments" ADD CONSTRAINT "pos_payments_kind" CHECK ("pos_payments"."kind" in ('sale', 'paid_in', 'payout', 'deposit'));--> statement-breakpoint
ALTER TABLE "pos_payments" ADD CONSTRAINT "pos_payments_fields" CHECK (case when "pos_payments"."kind" in ('sale', 'deposit')
        then num_nulls("pos_payments"."tendered", "pos_payments"."change") = 0 and "pos_payments"."change" >= 0
          and "pos_payments"."tendered" - "pos_payments"."change" = "pos_payments"."amount"
          and num_nulls("pos_payments"."reason", "pos_payments"."payee_category") = 2
        else num_nulls("pos_payments"."tendered", "pos_payments"."change") = 2
          and num_nulls("pos_payments"."reason", "pos_payments"."payee_category") = 0
      end);--> statement-breakpoint
DO $$
DECLARE
  name text;
BEGIN
  FOREACH name IN ARRAY ARRAY['pos_store_credits', 'pos_store_credit_movements', 'pos_sync_actions'] LOOP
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
CREATE POLICY "store_scope" ON "pos_sync_actions" AS RESTRICTIVE
  USING (
    (SELECT nullif(current_setting('app.store_ids', true), '')) IS NULL
    OR "store_id" = ANY ((SELECT current_setting('app.store_ids', true))::uuid[])
  );
--> statement-breakpoint
-- Store credit is money: a balance changes by a new movement, never an edit.
GRANT SELECT, INSERT ON "pos_store_credits", "pos_store_credit_movements" TO elise_app;--> statement-breakpoint
-- A sent command and its answer are fixed; only its resolution is written later.
GRANT SELECT, INSERT ON "pos_sync_actions" TO elise_app;--> statement-breakpoint
GRANT UPDATE ("resolved_by", "resolved_at", "resolution_note") ON "pos_sync_actions" TO elise_app;