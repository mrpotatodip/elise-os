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

  it("grant elise_auth no table, and elise_platform only what its reviewed uses need", async () => {
    const found = await test.db.execute(sql`
      select r.rolname as role, c.relname as table, a.privilege_type as privilege
      from pg_class c
      join pg_namespace n on n.oid = c.relnamespace
      cross join lateral aclexplode(c.relacl) a
      join pg_roles r on r.oid = a.grantee
      where n.nspname = 'public' and r.rolname in ('elise_auth', 'elise_platform')
      order by 1, 2, 3`);
    expect(found.rows).toEqual([
      { role: "elise_platform", table: "tenant_stores", privilege: "INSERT" },
      { role: "elise_platform", table: "tenants", privilege: "INSERT" },
    ]);
  });
});
