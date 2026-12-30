DROP INDEX "pos_orders_open_external_id";--> statement-breakpoint
ALTER TABLE "pos_orders" ADD COLUMN "external_id_held" boolean DEFAULT false NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "pos_orders_open_external_id" ON "pos_orders" USING btree ("tenant_id",lower("external_id")) WHERE "pos_orders"."status" = 'open' or "pos_orders"."external_id_held";--> statement-breakpoint
-- A round's state is the one column of it that changes.
GRANT UPDATE ("state") ON "golf_rounds" TO elise_app;--> statement-breakpoint
-- A paid or void order still never changes, apart from the number that finds it
-- and the hold on that number (ADR 0031).
DROP TRIGGER "keep_closed_orders" ON "pos_orders";--> statement-breakpoint
CREATE TRIGGER "keep_closed_orders" BEFORE UPDATE ON "pos_orders" FOR EACH ROW
WHEN (
  OLD.status <> 'open'
  AND to_jsonb(NEW) - ARRAY['external_id', 'external_id_held']
    IS DISTINCT FROM to_jsonb(OLD) - ARRAY['external_id', 'external_id_held']
) EXECUTE FUNCTION pos_keep_closed_orders();