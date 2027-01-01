-- A cart is changed during play, as the round's caddie is.
GRANT UPDATE ("cart_number") ON "golf_rounds" TO elise_app;--> statement-breakpoint
-- Every change to a round writes the audit log, with the function 0003 made.
CREATE TRIGGER "audit_row" AFTER UPDATE ON "golf_rounds" FOR EACH ROW EXECUTE FUNCTION audit_row();
