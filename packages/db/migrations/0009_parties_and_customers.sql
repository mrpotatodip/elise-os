CREATE TABLE "party_addresses" (
	"tenant_id" uuid NOT NULL,
	"id" uuid NOT NULL,
	"party_id" uuid NOT NULL,
	"line1" text NOT NULL,
	"line2" text,
	"city" text,
	"province" text,
	"postal_code" text,
	"country" text,
	CONSTRAINT "party_addresses_tenant_id_id_pk" PRIMARY KEY("tenant_id","id")
);
--> statement-breakpoint
CREATE TABLE "party_contacts" (
	"tenant_id" uuid NOT NULL,
	"id" uuid NOT NULL,
	"party_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"value" text NOT NULL,
	"match_key" text NOT NULL,
	CONSTRAINT "party_contacts_tenant_id_id_pk" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "party_contacts_kind" CHECK ("party_contacts"."kind" in ('phone', 'email'))
);
--> statement-breakpoint
CREATE TABLE "party_customers" (
	"tenant_id" uuid NOT NULL,
	"party_id" uuid NOT NULL,
	"customer_group_id" uuid,
	CONSTRAINT "party_customers_tenant_id_party_id_pk" PRIMARY KEY("tenant_id","party_id")
);
--> statement-breakpoint
CREATE TABLE "party_organisations" (
	"tenant_id" uuid NOT NULL,
	"party_id" uuid NOT NULL,
	"legal_name" text,
	"trade_name" text,
	CONSTRAINT "party_organisations_tenant_id_party_id_pk" PRIMARY KEY("tenant_id","party_id")
);
--> statement-breakpoint
CREATE TABLE "party_relationships" (
	"tenant_id" uuid NOT NULL,
	"id" uuid NOT NULL,
	"from_party_id" uuid NOT NULL,
	"to_party_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"starts_on" date NOT NULL,
	"ends_on" date,
	CONSTRAINT "party_relationships_tenant_id_id_pk" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "party_relationships_kind" CHECK ("party_relationships"."kind" in ('contact_for', 'works_for')),
	CONSTRAINT "party_relationships_two" CHECK ("party_relationships"."from_party_id" <> "party_relationships"."to_party_id"),
	CONSTRAINT "party_relationships_dates" CHECK ("party_relationships"."ends_on" is null or "party_relationships"."ends_on" >= "party_relationships"."starts_on")
);
--> statement-breakpoint
CREATE TABLE "party_tax_ids" (
	"tenant_id" uuid NOT NULL,
	"id" uuid NOT NULL,
	"party_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"number" text NOT NULL,
	"match_key" text NOT NULL,
	CONSTRAINT "party_tax_ids_tenant_id_id_pk" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "party_tax_ids_kind" CHECK ("party_tax_ids"."kind" in ('tin', 'senior', 'pwd'))
);
--> statement-breakpoint
CREATE TABLE "tenant_commands" (
	"tenant_id" uuid NOT NULL,
	"command_id" uuid NOT NULL,
	"answer" jsonb NOT NULL,
	"at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "tenant_commands_tenant_id_command_id_pk" PRIMARY KEY("tenant_id","command_id")
);
--> statement-breakpoint
ALTER TABLE "party_customer_groups" ADD COLUMN "is_default" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "party_persons" ADD COLUMN "given_name" text;--> statement-breakpoint
ALTER TABLE "party_persons" ADD COLUMN "family_name" text;--> statement-breakpoint
ALTER TABLE "party_persons" ADD COLUMN "birth_date" date;--> statement-breakpoint
ALTER TABLE "party_addresses" ADD CONSTRAINT "party_addresses_tenant_id_party_id_parties_tenant_id_id_fk" FOREIGN KEY ("tenant_id","party_id") REFERENCES "public"."parties"("tenant_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "party_contacts" ADD CONSTRAINT "party_contacts_tenant_id_party_id_parties_tenant_id_id_fk" FOREIGN KEY ("tenant_id","party_id") REFERENCES "public"."parties"("tenant_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "party_customers" ADD CONSTRAINT "party_customers_tenant_id_party_id_parties_tenant_id_id_fk" FOREIGN KEY ("tenant_id","party_id") REFERENCES "public"."parties"("tenant_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "party_customers" ADD CONSTRAINT "party_customers_tenant_id_customer_group_id_party_customer_groups_tenant_id_id_fk" FOREIGN KEY ("tenant_id","customer_group_id") REFERENCES "public"."party_customer_groups"("tenant_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "party_organisations" ADD CONSTRAINT "party_organisations_tenant_id_party_id_parties_tenant_id_id_fk" FOREIGN KEY ("tenant_id","party_id") REFERENCES "public"."parties"("tenant_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "party_relationships" ADD CONSTRAINT "party_relationships_tenant_id_from_party_id_parties_tenant_id_id_fk" FOREIGN KEY ("tenant_id","from_party_id") REFERENCES "public"."parties"("tenant_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "party_relationships" ADD CONSTRAINT "party_relationships_tenant_id_to_party_id_parties_tenant_id_id_fk" FOREIGN KEY ("tenant_id","to_party_id") REFERENCES "public"."parties"("tenant_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "party_tax_ids" ADD CONSTRAINT "party_tax_ids_tenant_id_party_id_parties_tenant_id_id_fk" FOREIGN KEY ("tenant_id","party_id") REFERENCES "public"."parties"("tenant_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tenant_commands" ADD CONSTRAINT "tenant_commands_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "party_addresses_tenant_id_party_id_index" ON "party_addresses" USING btree ("tenant_id","party_id");--> statement-breakpoint
CREATE INDEX "party_contacts_tenant_id_party_id_index" ON "party_contacts" USING btree ("tenant_id","party_id");--> statement-breakpoint
CREATE INDEX "party_contacts_tenant_id_kind_match_key_index" ON "party_contacts" USING btree ("tenant_id","kind","match_key");--> statement-breakpoint
CREATE INDEX "party_relationships_tenant_id_from_party_id_index" ON "party_relationships" USING btree ("tenant_id","from_party_id");--> statement-breakpoint
CREATE INDEX "party_relationships_tenant_id_to_party_id_index" ON "party_relationships" USING btree ("tenant_id","to_party_id");--> statement-breakpoint
CREATE INDEX "party_tax_ids_tenant_id_party_id_index" ON "party_tax_ids" USING btree ("tenant_id","party_id");--> statement-breakpoint
CREATE INDEX "party_tax_ids_tenant_id_kind_match_key_index" ON "party_tax_ids" USING btree ("tenant_id","kind","match_key");--> statement-breakpoint
CREATE UNIQUE INDEX "party_customer_groups_one_default" ON "party_customer_groups" USING btree ("tenant_id") WHERE "party_customer_groups"."is_default";--> statement-breakpoint
DO $$
DECLARE
  name text;
BEGIN
  FOREACH name IN ARRAY ARRAY[
    'party_organisations', 'party_contacts', 'party_addresses', 'party_tax_ids', 'party_relationships',
    'party_customers', 'tenant_commands'
  ] LOOP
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
GRANT SELECT, INSERT, UPDATE ON "party_organisations", "party_contacts", "party_addresses", "party_tax_ids",
  "party_relationships", "party_customers" TO elise_app;--> statement-breakpoint
-- The answer to a command is kept as it was first given.
GRANT SELECT, INSERT ON "tenant_commands" TO elise_app;--> statement-breakpoint
CREATE FUNCTION party_kind_fixed() RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
BEGIN
  IF NEW.kind <> OLD.kind THEN
    RAISE EXCEPTION 'a party''s kind never changes';
  END IF;
  RETURN NEW;
END $$;--> statement-breakpoint
ALTER FUNCTION party_kind_fixed() OWNER TO elise_owner;--> statement-breakpoint
CREATE TRIGGER "party_kind_fixed" BEFORE UPDATE ON "parties" FOR EACH ROW EXECUTE FUNCTION party_kind_fixed();--> statement-breakpoint
-- Every change to a party or a customer group writes the audit log, with the function 0003 made.
DO $$
DECLARE
  name text;
BEGIN
  FOREACH name IN ARRAY ARRAY[
    'parties', 'party_persons', 'party_organisations', 'party_contacts', 'party_addresses', 'party_tax_ids',
    'party_relationships', 'party_customers', 'party_customer_groups'
  ] LOOP
    EXECUTE format(
      'CREATE TRIGGER audit_row AFTER INSERT OR UPDATE OR DELETE ON %I FOR EACH ROW EXECUTE FUNCTION audit_row()',
      name
    );
  END LOOP;
END $$;