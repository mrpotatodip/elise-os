CREATE TABLE "pos_shifts" (
	"tenant_id" uuid NOT NULL,
	"id" uuid NOT NULL,
	"store_id" uuid NOT NULL,
	"terminal_id" uuid NOT NULL,
	"opened_by" uuid NOT NULL,
	"opening_float" bigint NOT NULL,
	"opened_at" timestamp with time zone NOT NULL,
	"closed_by" uuid,
	"closed_at" timestamp with time zone,
	"counted_cash" bigint,
	"expected_cash" bigint,
	"variance" bigint,
	"close_reason" text,
	"close_command_id" uuid,
	CONSTRAINT "pos_shifts_tenant_id_id_pk" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "pos_shifts_opening_float" CHECK ("pos_shifts"."opening_float" >= 0),
	CONSTRAINT "pos_shifts_counted_cash" CHECK ("pos_shifts"."counted_cash" >= 0),
	CONSTRAINT "pos_shifts_variance" CHECK ("pos_shifts"."variance" = "pos_shifts"."counted_cash" - "pos_shifts"."expected_cash"),
	CONSTRAINT "pos_shifts_close" CHECK (num_nulls("pos_shifts"."closed_by", "pos_shifts"."closed_at", "pos_shifts"."counted_cash", "pos_shifts"."expected_cash", "pos_shifts"."variance", "pos_shifts"."close_reason", "pos_shifts"."close_command_id") in (0, 7))
);
--> statement-breakpoint
ALTER TABLE "pos_shifts" ADD CONSTRAINT "pos_shifts_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pos_shifts" ADD CONSTRAINT "pos_shifts_tenant_id_store_id_tenant_stores_tenant_id_id_fk" FOREIGN KEY ("tenant_id","store_id") REFERENCES "public"."tenant_stores"("tenant_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pos_shifts" ADD CONSTRAINT "pos_shifts_tenant_id_terminal_id_tenant_terminals_tenant_id_id_fk" FOREIGN KEY ("tenant_id","terminal_id") REFERENCES "public"."tenant_terminals"("tenant_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pos_shifts" ADD CONSTRAINT "pos_shifts_tenant_id_opened_by_party_staff_tenant_id_party_id_fk" FOREIGN KEY ("tenant_id","opened_by") REFERENCES "public"."party_staff"("tenant_id","party_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pos_shifts" ADD CONSTRAINT "pos_shifts_tenant_id_closed_by_party_staff_tenant_id_party_id_fk" FOREIGN KEY ("tenant_id","closed_by") REFERENCES "public"."party_staff"("tenant_id","party_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "pos_shifts_open_per_terminal" ON "pos_shifts" USING btree ("tenant_id","terminal_id") WHERE "pos_shifts"."closed_at" is null;--> statement-breakpoint
CREATE INDEX "pos_shifts_tenant_id_terminal_id_index" ON "pos_shifts" USING btree ("tenant_id","terminal_id");--> statement-breakpoint
ALTER TABLE "pos_shifts" OWNER TO elise_owner;--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON "pos_shifts" TO elise_app;--> statement-breakpoint
ALTER TABLE "pos_shifts" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "pos_shifts" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "pos_shifts"
  USING ("tenant_id" = (SELECT nullif(current_setting('app.tenant_id', true), ''))::uuid)
  WITH CHECK ("tenant_id" = (SELECT nullif(current_setting('app.tenant_id', true), ''))::uuid);--> statement-breakpoint
CREATE POLICY "store_scope" ON "pos_shifts" AS RESTRICTIVE
  USING (
    (SELECT nullif(current_setting('app.store_ids', true), '')) IS NULL
    OR "store_id" = ANY ((SELECT current_setting('app.store_ids', true))::uuid[])
  );
--> statement-breakpoint
CREATE FUNCTION pos_keep_closed_shift() RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
BEGIN
  IF OLD.closed_at IS NOT NULL THEN
    RAISE EXCEPTION 'A closed shift never changes' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;--> statement-breakpoint
CREATE TRIGGER "keep_closed_shift" BEFORE UPDATE ON "pos_shifts" FOR EACH ROW EXECUTE FUNCTION pos_keep_closed_shift();
