-- A new tenant with the POS starts with a cash tender type. createTenant and switch-module add it
-- as elise_platform, unless the tenant already keeps one.
GRANT SELECT ("tenant_id", "id", "key", "kind"), INSERT ON "pos_tender_types" TO elise_platform;
