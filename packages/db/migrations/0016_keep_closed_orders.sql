CREATE FUNCTION pos_refuse_line_of_closed_order() RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pos_orders WHERE tenant_id = NEW.tenant_id AND id = NEW.order_id AND status <> 'open'
  ) THEN
    RAISE EXCEPTION 'A paid or void order takes no new line' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;--> statement-breakpoint
CREATE TRIGGER "refuse_line_of_closed_order" BEFORE INSERT ON "pos_order_lines" FOR EACH ROW EXECUTE FUNCTION pos_refuse_line_of_closed_order();--> statement-breakpoint
CREATE FUNCTION pos_keep_closed_orders() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'A paid or void order never changes' USING ERRCODE = 'check_violation';
END $$;--> statement-breakpoint
CREATE TRIGGER "keep_closed_orders" BEFORE UPDATE ON "pos_orders" FOR EACH ROW WHEN (OLD.status <> 'open') EXECUTE FUNCTION pos_keep_closed_orders();
