ALTER TABLE "pos_skus" ADD COLUMN "customer_rule" text DEFAULT 'none' NOT NULL;--> statement-breakpoint
ALTER TABLE "pos_modifier_groups" ADD CONSTRAINT "pos_modifier_groups_required" CHECK (not "pos_modifier_groups"."required" or "pos_modifier_groups"."min_picks" >= 1);--> statement-breakpoint
ALTER TABLE "pos_skus" ADD CONSTRAINT "pos_skus_customer_rule" CHECK ("pos_skus"."customer_rule" in ('none', 'any', 'person'));--> statement-breakpoint
-- Every change to the catalogue writes the audit log, with the function 0003 made.
DO $$
DECLARE
  name text;
BEGIN
  FOREACH name IN ARRAY ARRAY[
    'pos_categories', 'pos_tax_classes', 'pos_channels', 'pos_products', 'pos_skus', 'pos_modifier_groups',
    'pos_modifier_choices', 'pos_product_modifier_groups', 'pos_bundles', 'pos_bundle_components'
  ] LOOP
    EXECUTE format(
      'CREATE TRIGGER audit_row AFTER INSERT OR UPDATE OR DELETE ON %I FOR EACH ROW EXECUTE FUNCTION audit_row()',
      name
    );
  END LOOP;
END $$;