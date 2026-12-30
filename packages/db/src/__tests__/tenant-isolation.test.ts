import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type { TxOf } from "../database.ts";
import { posCategories, posPriceRows, posSkus } from "../schema/index.ts";
import { withTenant } from "../with-tenant.ts";
import { idFor, seedTenant, type SeededTenant } from "./seed.ts";
import { openTestDb, type TestDb } from "./test-db.ts";

let test: TestDb;
let acme: SeededTenant;
let other: SeededTenant;
let tenantTables: string[];

type Tx = TxOf<TestDb["db"]>;

const scopeOf = (tenant: SeededTenant) => ({
  tenantId: tenant.tenantId,
  storeIds: null,
  staffId: null,
  terminalId: null,
});

const asTenant = <Result>(tenant: SeededTenant, run: (tx: Tx) => Promise<Result>) =>
  withTenant(test.db, scopeOf(tenant), run);

const tenantColumn = (table: string) => (table === "tenants" ? "id" : "tenant_id");

const tenantIdsIn = async (tx: Tx, table: string) => {
  const result = await tx.execute(sql.raw(`select ${tenantColumn(table)}::text as tenant from "${table}"`));
  return result.rows.map((row) => String(row["tenant"]));
};

const postgresError = (run: Promise<unknown>) =>
  run.then(
    () => "no error",
    (error: Error) => (error.cause instanceof Error ? error.cause.message : error.message),
  );

beforeAll(async () => {
  test = await openTestDb();
  acme = await seedTenant(test, 1);
  other = await seedTenant(test, 2);
  const found = await test.db.execute(sql`
    select distinct c.relname as name
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
    join pg_attribute a on a.attrelid = c.oid and a.attname in ('tenant_id') and not a.attisdropped
    where n.nspname = 'public' and c.relkind = 'r'
    order by c.relname`);
  tenantTables = ["tenants", ...found.rows.map((row) => String(row["name"]))];
  await test.asApp();
});

afterAll(async () => {
  await test.close();
});

describe("every tenant table", () => {
  it("has row-level security enabled and forced, with a tenant_isolation policy", async () => {
    await test.asOwner();
    const found = await test.db.execute(sql`
      select c.relname as name, c.relrowsecurity as enabled, c.relforcerowsecurity as forced,
        exists (select 1 from pg_policies p where p.tablename = c.relname and p.policyname = 'tenant_isolation') as policy
      from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public' and c.relkind = 'r' and c.relname <> '__drizzle_migrations'`);
    await test.asApp();
    const unprotected = found.rows.filter((row) => !(row["enabled"] && row["forced"] && row["policy"]));
    expect(unprotected.map((row) => row["name"])).toEqual([]);
    expect(found.rows).toHaveLength(tenantTables.length);
  });
});

describe("two tenants", () => {
  it("each sees only its own rows in every table, with no filter in the query", async () => {
    const mine = await asTenant(acme, (tx) => Promise.all(tenantTables.map((table) => tenantIdsIn(tx, table))));
    const theirs = await asTenant(other, (tx) => Promise.all(tenantTables.map((table) => tenantIdsIn(tx, table))));
    expect(mine.every((rows) => rows.length > 0 && rows.every((tenant) => tenant === acme.tenantId))).toBe(true);
    expect(theirs.every((rows) => rows.length > 0 && rows.every((tenant) => tenant === other.tenantId))).toBe(true);
  });

  it("a request with no tenant set sees no row in any table", async () => {
    const found = await test.db.transaction((tx) => Promise.all(tenantTables.map((table) => tenantIdsIn(tx, table))));
    expect(found.map((rows) => rows.length)).toEqual(tenantTables.map(() => 0));
  });

  it("cannot insert a row for the other tenant", async () => {
    const forged = asTenant(acme, (tx) =>
      tx.insert(posCategories).values({ tenantId: other.tenantId, id: idFor(1, 900), name: "Forged" }),
    );
    expect(await postgresError(forged)).toMatch(/row-level security/u);
  });

  it("cannot insert a row with no tenant set", async () => {
    const forged = test.db.transaction((tx) =>
      tx.insert(posCategories).values({ tenantId: acme.tenantId, id: idFor(1, 901), name: "Forged" }),
    );
    expect(await postgresError(forged)).toMatch(/row-level security/u);
  });

  it("cannot change the other tenant's rows", async () => {
    const changed = await asTenant(acme, (tx) =>
      tx
        .update(posSkus)
        .set({ variant: "Forged" })
        .where(sql`${posSkus.tenantId} = ${other.tenantId}`)
        .returning(),
    );
    expect(changed).toEqual([]);
  });
});

describe("records that are never changed", () => {
  it("refuses an update to a price row", async () => {
    const changed = asTenant(acme, (tx) => tx.update(posPriceRows).set({ price: 1 }));
    expect(await postgresError(changed)).toMatch(/permission denied/u);
  });

  it("refuses a delete from every table", async () => {
    const refused = await Promise.all(
      tenantTables.map((table) => postgresError(asTenant(acme, (tx) => tx.execute(sql.raw(`delete from "${table}"`))))),
    );
    expect(refused).toEqual(tenantTables.map((table) => `permission denied for table ${table}`));
  });
});
