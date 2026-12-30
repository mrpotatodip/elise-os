-- A new tenant starts with its standard price list and its counter channel (ADR 0009). The
-- price data version triggers and the price list check run as elise_platform while it inserts them.
GRANT INSERT ON "pos_price_lists", "pos_channels" TO elise_platform;--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON "pos_settings" TO elise_platform;--> statement-breakpoint
GRANT SELECT ("tenant_id", "id") ON "tenant_stores" TO elise_platform;--> statement-breakpoint
-- Every change to a price or a holiday writes the audit log, with the function 0003 made.
DO $$
DECLARE
  name text;
BEGIN
  FOREACH name IN ARRAY ARRAY['pos_price_lists', 'pos_price_rows', 'tenant_store_holidays'] LOOP
    EXECUTE format(
      'CREATE TRIGGER audit_row AFTER INSERT OR UPDATE OR DELETE ON %I FOR EACH ROW EXECUTE FUNCTION audit_row()',
      name
    );
  END LOOP;
END $$;
