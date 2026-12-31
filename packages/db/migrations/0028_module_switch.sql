-- The operator's switch-module command (ADR 0036) turns a module on for a tenant that already has data.
GRANT SELECT ("tenant_id", "module", "enabled"), UPDATE ("enabled") ON "tenant_modules" TO elise_platform;--> statement-breakpoint
GRANT SELECT ("id") ON "tenants" TO elise_platform;--> statement-breakpoint
GRANT SELECT ("tenant_id", "id", "name", "permissions"), UPDATE ("permissions") ON "access_roles" TO elise_platform;--> statement-breakpoint
GRANT SELECT ("tenant_id", "standard") ON "pos_price_lists" TO elise_platform;--> statement-breakpoint
GRANT SELECT ("tenant_id", "key") ON "pos_channels" TO elise_platform;--> statement-breakpoint
CREATE TRIGGER "audit_row" AFTER INSERT OR UPDATE OR DELETE ON "tenant_modules" FOR EACH ROW EXECUTE FUNCTION audit_row();
