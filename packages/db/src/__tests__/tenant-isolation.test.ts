import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type { Id } from "@repo/core";

import type { TxOf } from "../database.ts";
import {
  partyPersons,
  partyStaff,
  posAllocations,
  posPayments,
  posPriceRows,
  posStoreCreditMovements,
  posStoreCredits,
  posSyncActions,
  tenantModules,
  tenants,
} from "../schema/index.ts";
import { withAuth } from "../with-auth.ts";
import { withTenant } from "../with-tenant.ts";
import { idFor, seedTenant, type SeededTenant } from "./seed.ts";
import { openTestDb, type TestDb } from "./test-db.ts";

let test: TestDb;
let acme: SeededTenant;
let other: SeededTenant;
let tenantTables: string[];
let otherRows: Map<string, string>;

type Tx = TxOf<TestDb["db"]>;

const NEVER_INSERTED = new Set(["tenants", "tenant_modules"]);
const NEVER_UPDATED = new Set([
  ...NEVER_INSERTED,
  "pos_price_rows",
  "pos_bundle_components",
  "pos_order_line_modifiers",
  "pos_payments",
  "pos_allocations",
  "pos_store_credits",
  "pos_store_credit_movements",
  "pos_sync_actions",
  "golf_passports",
  "golf_rounds",
  "golf_round_lines",
  "golf_outlets",
  "golf_outlet_terminals",
  "golf_memberships",
  "golf_bag_drops",
  "audit_log",
  "tenant_commands",
]);

const insertRefusal = (table: string) =>
  NEVER_INSERTED.has(table)
    ? `permission denied for table ${table}`
    : `new row violates row-level security policy for table "${table}"`;

const insertOtherRow = (tx: Tx, table: string) =>
  tx.execute(
    sql`insert into ${sql.identifier(table)}
      select * from jsonb_populate_record(null::${sql.identifier(table)}, ${otherRows.get(table)}::jsonb)`,
  );

const settingsOn = async (db: Tx | TestDb["db"]) => {
  const result = await db.execute(sql`
    select coalesce(current_setting('app.tenant_id', true), '') as tenant,
      coalesce(current_setting('app.store_ids', true), '') as stores,
      coalesce(current_setting('app.staff_id', true), '') as staff,
      coalesce(current_setting('app.terminal_id', true), '') as terminal`);
  return result.rows[0];
};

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
  const copies = await Promise.all(
    tenantTables.map(async (table) => {
      const copy = await test.db.execute(sql`
        select to_jsonb(t)::text as row from ${sql.identifier(table)} t
        where ${sql.identifier(tenantColumn(table))} = ${other.tenantId} limit 1`);
      return [table, String(copy.rows[0]?.["row"])] as const;
    }),
  );
  otherRows = new Map(copies);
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
      where n.nspname = 'public' and c.relkind = 'r' and c.relname <> '__drizzle_migrations'
        and not starts_with(c.relname, 'platform_')`);
    await test.asApp();
    const unprotected = found.rows.filter((row) => !(row["enabled"] && row["forced"] && row["policy"]));
    expect(unprotected.map((row) => row["name"])).toEqual([]);
    expect(found.rows).toHaveLength(tenantTables.length);
  });

  it("has a restrictive store_scope policy when it has a store_id", async () => {
    await test.asOwner();
    const found = await test.db.execute(sql`
      select c.relname as name,
        exists (select 1 from pg_policies p
          where p.tablename = c.relname and p.policyname = 'store_scope' and p.permissive = 'RESTRICTIVE') as scoped
      from pg_class c join pg_namespace n on n.oid = c.relnamespace
      join pg_attribute a on a.attrelid = c.oid and a.attname = 'store_id' and not a.attisdropped
      where n.nspname = 'public' and c.relkind = 'r'`);
    await test.asApp();
    expect(found.rows.filter((row) => !row["scoped"])).toEqual([]);
    expect(found.rows.length).toBeGreaterThan(0);
  });
});

describe("every platform table", () => {
  it("has no tenant_id, and elise_app has no grant on it", async () => {
    await test.asOwner();
    const found = await test.db.execute(sql`
      select c.relname as name,
        exists (select 1 from pg_attribute a where a.attrelid = c.oid and a.attname = 'tenant_id') as tenanted,
        has_table_privilege('elise_app', c.oid, 'select, insert, update, delete')
          or has_any_column_privilege('elise_app', c.oid, 'select, insert, update') as granted
      from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public' and c.relkind = 'r' and starts_with(c.relname, 'platform_')
      order by 1`);
    await test.asApp();
    expect(found.rows).toEqual([
      { name: "platform_accounts", tenanted: false, granted: false },
      { name: "platform_logins", tenanted: false, granted: false },
      { name: "platform_sessions", tenanted: false, granted: false },
      { name: "platform_sign_in_tries", tenanted: false, granted: false },
      { name: "platform_superusers", tenanted: false, granted: false },
    ]);
  });
});

describe("elise_auth, before a tenant is picked", () => {
  const seenBy = (loginId: Id<"Login"> | null) =>
    withAuth(test.db, loginId, async (tx) => ({
      tenants: (await tx.select({ id: tenants.id }).from(tenants)).map((row) => row.id),
      persons: (await tx.select({ id: partyPersons.partyId }).from(partyPersons)).map((row) => row.id),
      staff: (await tx.select({ id: partyStaff.partyId }).from(partyStaff)).map((row) => row.id),
    }));

  it("reads of the tenant tables only the rows of the one login it names", async () => {
    expect(await seenBy(acme.loginId)).toEqual({
      tenants: [acme.tenantId],
      persons: [acme.staffId],
      staff: [acme.staffId],
    });
    expect(await seenBy(null)).toEqual({ tenants: [], persons: [], staff: [] });
  });

  it("reads of the invites only the one whose token hash it names", async () => {
    const invitesSeen = (tokenHash: string | null) =>
      withAuth(test.db, null, async (tx) => {
        if (tokenHash !== null) await tx.execute(sql`select set_config('app.invite_token_hash', ${tokenHash}, true)`);
        const found = await tx.execute(sql`select tenant_id from party_invites`);
        return found.rows.map((row) => row["tenant_id"]);
      });
    expect(await invitesSeen("token-hash-1")).toEqual([acme.tenantId]);
    expect(await invitesSeen(null)).toEqual([]);
  });

  it("reads of the terminals only the one whose pairing code or credential hash it names", async () => {
    const terminalsSeen = (setting: string | null, hash: string) =>
      withAuth(test.db, null, async (tx) => {
        if (setting !== null) await tx.execute(sql`select set_config(${setting}, ${hash}, true)`);
        const found = await tx.execute(sql`select tenant_id from tenant_terminals`);
        return found.rows.map((row) => row["tenant_id"]);
      });
    expect(await terminalsSeen("app.device_credential_hash", "credential-hash-1")).toEqual([acme.tenantId]);
    expect(await terminalsSeen("app.pairing_code_hash", "credential-hash-1")).toEqual([]);
    expect(await terminalsSeen(null, "")).toEqual([]);
  });

  it("reads no other column of a tenant table", async () => {
    const read = withAuth(test.db, acme.loginId, (tx) => tx.select().from(partyStaff));
    expect(await postgresError(read)).toBe("permission denied for table party_staff");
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

  it("cannot insert a row for the other tenant in any table", async () => {
    const refused = await Promise.all(
      tenantTables.map((table) => postgresError(asTenant(acme, (tx) => insertOtherRow(tx, table)))),
    );
    expect(refused).toEqual(tenantTables.map(insertRefusal));
  });

  it("cannot insert a row with no tenant set in any table", async () => {
    const refused = await Promise.all(
      tenantTables.map((table) => postgresError(test.db.transaction((tx) => insertOtherRow(tx, table)))),
    );
    expect(refused).toEqual(tenantTables.map(insertRefusal));
  });

  it("cannot change the other tenant's rows in any table", async () => {
    const outcomes = await Promise.all(
      tenantTables.map((table) => {
        const column = sql.identifier(tenantColumn(table));
        const update = asTenant(acme, (tx) =>
          tx.execute(
            sql`update ${sql.identifier(table)} set ${column} = ${column} where ${column} = ${other.tenantId} returning 1`,
          ),
        );
        return update.then(
          (result) => `${result.rows.length} rows`,
          (error: Error) => (error.cause instanceof Error ? error.cause.message : error.message),
        );
      }),
    );
    expect(outcomes).toEqual(
      tenantTables.map((table) => (NEVER_UPDATED.has(table) ? `permission denied for table ${table}` : "0 rows")),
    );
  });
});

describe("the tenant settings on a reused connection", () => {
  it("last until the transaction commits or rolls back, and no longer", async () => {
    const staffId = idFor<"Staff">(1, 800);
    const terminalId = idFor<"Terminal">(1, 801);
    const scope = { tenantId: acme.tenantId, storeIds: [acme.storeId], staffId, terminalId };
    const inside = await withTenant(test.db, scope, settingsOn);
    const afterCommit = await settingsOn(test.db);
    await postgresError(withTenant(test.db, scope, () => Promise.reject(new Error("The request failed"))));
    const afterRollback = await settingsOn(test.db);
    expect(inside).toEqual({
      tenant: acme.tenantId,
      stores: `{${acme.storeId}}`,
      staff: staffId,
      terminal: terminalId,
    });
    expect([afterCommit, afterRollback]).toEqual([
      { tenant: "", stores: "", staff: "", terminal: "" },
      { tenant: "", stores: "", staff: "", terminal: "" },
    ]);
  });
});

describe("a tenant's modules", () => {
  it("are read by a tenant request and never turned on by it", async () => {
    const on = await asTenant(acme, (tx) => tx.select().from(tenantModules));
    expect(on).toEqual([{ tenantId: acme.tenantId, module: "pos", enabled: true }]);
    const added = asTenant(acme, (tx) => tx.insert(tenantModules).values({ tenantId: acme.tenantId, module: "golf" }));
    expect(await postgresError(added)).toBe("permission denied for table tenant_modules");
    const changed = asTenant(acme, (tx) => tx.update(tenantModules).set({ enabled: false }));
    expect(await postgresError(changed)).toBe("permission denied for table tenant_modules");
  });
});

describe("records that are never changed", () => {
  it("refuses an update to a price row", async () => {
    const changed = asTenant(acme, (tx) => tx.update(posPriceRows).set({ price: 1 }));
    expect(await postgresError(changed)).toMatch(/permission denied/u);
  });

  it("refuses an update to a payment or to an allocation", async () => {
    const payment = asTenant(acme, (tx) => tx.update(posPayments).set({ reference: "Rewritten" }));
    expect(await postgresError(payment)).toBe("permission denied for table pos_payments");
    const allocation = asTenant(acme, (tx) => tx.update(posAllocations).set({ amount: 1 }));
    expect(await postgresError(allocation)).toBe("permission denied for table pos_allocations");
  });

  it("refuses an update to store credit or to its movements", async () => {
    const credit = asTenant(acme, (tx) => tx.update(posStoreCredits).set({ holderId: null }));
    expect(await postgresError(credit)).toBe("permission denied for table pos_store_credits");
    const movement = asTenant(acme, (tx) => tx.update(posStoreCreditMovements).set({ amount: 1 }));
    expect(await postgresError(movement)).toBe("permission denied for table pos_store_credit_movements");
  });

  it("lets a sync action be resolved and never rewritten", async () => {
    const rewritten = asTenant(acme, (tx) => tx.update(posSyncActions).set({ outcome: "sent" }));
    expect(await postgresError(rewritten)).toBe("permission denied for table pos_sync_actions");
    const resolved = asTenant(acme, (tx) =>
      tx.update(posSyncActions).set({ resolvedBy: acme.staffId, resolvedAt: new Date(), resolutionNote: "Seen" }),
    );
    expect(await postgresError(resolved)).toBe("no error");
  });

  it("refuses a delete from every table", async () => {
    const refused = await Promise.all(
      tenantTables.map((table) => postgresError(asTenant(acme, (tx) => tx.execute(sql.raw(`delete from "${table}"`))))),
    );
    expect(refused).toEqual(tenantTables.map((table) => `permission denied for table ${table}`));
  });
});
