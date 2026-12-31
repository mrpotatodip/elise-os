-- The operator's switch-module command (ADR 0036) refuses to switch a module off while it has unfinished work.
GRANT SELECT ("tenant_id", "id", "status", "number") ON "pos_orders" TO elise_platform;--> statement-breakpoint
GRANT SELECT ("tenant_id", "order_id", "number") ON "golf_passports" TO elise_platform;--> statement-breakpoint
GRANT SELECT ("tenant_id", "order_id", "state") ON "golf_rounds" TO elise_platform;--> statement-breakpoint
GRANT SELECT ("tenant_id", "key_number", "status") ON "golf_locker_keys" TO elise_platform;--> statement-breakpoint
GRANT SELECT ("tenant_id", "terminal_id", "closed_at") ON "pos_shifts" TO elise_platform;--> statement-breakpoint
GRANT SELECT ("tenant_id", "id", "code") ON "tenant_terminals" TO elise_platform;
