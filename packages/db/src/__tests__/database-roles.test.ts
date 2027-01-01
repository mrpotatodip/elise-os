import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { openTestDb, type TestDb } from "./test-db.ts";

let test: TestDb;

beforeAll(async () => {
  test = await openTestDb();
});

afterAll(async () => {
  await test.close();
});

describe("the database roles", () => {
  it("are four, none a superuser, and only elise_platform bypasses row-level security", async () => {
    const found = await test.db.execute(sql`
      select rolname as name, rolsuper as superuser, rolbypassrls as bypasses
      from pg_roles where rolname like 'elise\_%' order by rolname`);
    expect(found.rows).toEqual([
      { name: "elise_app", superuser: false, bypasses: false },
      { name: "elise_auth", superuser: false, bypasses: false },
      { name: "elise_owner", superuser: false, bypasses: false },
      { name: "elise_platform", superuser: false, bypasses: true },
    ]);
  });

  it("leave every table owned by elise_owner", async () => {
    const found = await test.db.execute(sql`
      select tablename as name from pg_tables where schemaname = 'public' and tableowner <> 'elise_owner'`);
    expect(found.rows).toEqual([]);
  });

  it("grant elise_auth and elise_platform only what their reviewed uses need", async () => {
    const found = await test.db.execute(sql`
      with grants as (
        select c.oid, c.relname as name, a.grantee, a.privilege_type as privilege, null as column
        from pg_class c cross join lateral aclexplode(c.relacl) a
        where c.relnamespace = 'public'::regnamespace
        union all
        select c.oid, c.relname, a.grantee, a.privilege_type, t.attname
        from pg_class c
        join pg_attribute t on t.attrelid = c.oid
        cross join lateral aclexplode(t.attacl) a
        where c.relnamespace = 'public'::regnamespace
      )
      select r.rolname || ' ' || privilege || ' ' || name
          || coalesce('(' || string_agg(g.column, ', ' order by g.column) || ')', '') as grant
      from grants g join pg_roles r on r.oid = g.grantee
      where r.rolname in ('elise_auth', 'elise_platform')
      group by r.rolname, name, privilege
      order by 1`);
    expect(found.rows.map((row) => row["grant"])).toEqual([
      "elise_auth DELETE platform_sessions",
      "elise_auth DELETE platform_sign_in_tries",
      "elise_auth INSERT platform_accounts",
      "elise_auth INSERT platform_logins",
      "elise_auth INSERT platform_sessions",
      "elise_auth INSERT platform_sign_in_tries",
      "elise_auth SELECT party_invites(accepted_at, email, expires_at, id, party_id, tenant_id, token_hash)",
      "elise_auth SELECT party_persons(login_id, party_id, tenant_id)",
      "elise_auth SELECT party_staff(ended_at, party_id, tenant_id)",
      "elise_auth SELECT platform_accounts",
      "elise_auth SELECT platform_logins",
      "elise_auth SELECT platform_sessions",
      "elise_auth SELECT platform_sign_in_tries",
      "elise_auth SELECT platform_superusers(login_id)",
      "elise_auth SELECT tenant_terminals(credential_hash, id, pairing_code_hash, pairing_expires_at, revoked_at, store_id, tenant_id)",
      "elise_auth SELECT tenants(id, name)",
      "elise_auth UPDATE platform_sessions",
      "elise_auth UPDATE platform_sign_in_tries",
      "elise_platform DELETE platform_sessions",
      "elise_platform DELETE platform_sign_in_tries",
      "elise_platform DELETE platform_superusers",
      "elise_platform INSERT access_roles",
      "elise_platform INSERT audit_log",
      "elise_platform INSERT parties",
      "elise_platform INSERT party_persons",
      "elise_platform INSERT party_staff",
      "elise_platform INSERT platform_accounts",
      "elise_platform INSERT platform_logins",
      "elise_platform INSERT platform_superusers",
      "elise_platform INSERT pos_channels",
      "elise_platform INSERT pos_price_lists",
      "elise_platform INSERT pos_settings",
      "elise_platform INSERT pos_tender_types",
      "elise_platform INSERT tenant_modules",
      "elise_platform INSERT tenant_stores",
      "elise_platform INSERT tenants",
      "elise_platform SELECT access_roles(id, name, permissions, tenant_id)",
      "elise_platform SELECT golf_bag_drops(bag_tag, released_at, tenant_id)",
      "elise_platform SELECT golf_locker_keys(key_number, status, tenant_id)",
      "elise_platform SELECT golf_passports(number, order_id, tenant_id)",
      "elise_platform SELECT golf_rounds(order_id, state, tenant_id)",
      "elise_platform SELECT platform_accounts(provider_id, user_id)",
      "elise_platform SELECT platform_logins(email, id)",
      "elise_platform SELECT platform_sessions(user_id)",
      "elise_platform SELECT platform_sign_in_tries(email)",
      "elise_platform SELECT platform_superusers(login_id)",
      "elise_platform SELECT pos_channels(key, tenant_id)",
      "elise_platform SELECT pos_orders(id, number, status, tenant_id)",
      "elise_platform SELECT pos_price_lists(standard, tenant_id)",
      "elise_platform SELECT pos_settings",
      "elise_platform SELECT pos_shifts(closed_at, tenant_id, terminal_id)",
      "elise_platform SELECT pos_tender_types(id, key, kind, tenant_id)",
      "elise_platform SELECT tenant_modules(enabled, module, tenant_id)",
      "elise_platform SELECT tenant_stores(id, tenant_id)",
      "elise_platform SELECT tenant_terminals(code, id, tenant_id)",
      "elise_platform SELECT tenants(id, name)",
      "elise_platform UPDATE access_roles(permissions)",
      "elise_platform UPDATE platform_accounts(password, updated_at)",
      "elise_platform UPDATE pos_settings",
      "elise_platform UPDATE tenant_modules(enabled)",
    ]);
  });
});
