-- The other three roles of docs/design/multi-tenancy.md section 3; 0000 made elise_app.
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'elise_owner') THEN
    CREATE ROLE elise_owner NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'elise_auth') THEN
    CREATE ROLE elise_auth NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'elise_platform') THEN
    CREATE ROLE elise_platform NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE BYPASSRLS;
  END IF;
END $$;--> statement-breakpoint
-- elise_owner owns every table. A later migration hands each table it creates to it.
GRANT elise_owner TO CURRENT_USER;--> statement-breakpoint
GRANT USAGE, CREATE ON SCHEMA public TO elise_owner;--> statement-breakpoint
DO $$
DECLARE
  name text;
BEGIN
  FOR name IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' LOOP
    EXECUTE format('ALTER TABLE public.%I OWNER TO elise_owner', name);
  END LOOP;
END $$;--> statement-breakpoint
-- elise_auth gets a table grant only with the sign-in code that reads that table.
GRANT USAGE ON SCHEMA public TO elise_auth, elise_platform;--> statement-breakpoint
GRANT INSERT ON "tenants", "tenant_stores" TO elise_platform;
