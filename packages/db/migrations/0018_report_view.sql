-- Gives report.view to the Manager role of every tenant with the POS: nobody can grant what they do not hold (ADR 0022).
-- Forced row-level security would hide every tenant's rows from the migrating user, so it is lifted for this transaction only.
ALTER TABLE "access_roles" NO FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "tenant_modules" NO FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "audit_log" NO FORCE ROW LEVEL SECURITY;--> statement-breakpoint
UPDATE "access_roles" AS r SET "permissions" = array_append(r."permissions", 'report.view')
WHERE r."name" = 'Manager'
  AND NOT 'report.view' = ANY (r."permissions")
  AND EXISTS (SELECT 1 FROM "tenant_modules" m WHERE m."tenant_id" = r."tenant_id" AND m."module" = 'pos');--> statement-breakpoint
ALTER TABLE "access_roles" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "tenant_modules" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "audit_log" FORCE ROW LEVEL SECURITY;
