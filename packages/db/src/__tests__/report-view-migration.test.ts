import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

import { parseLocalTime, parseTimeZone } from "@repo/core";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { createTenant } from "../create-tenant.ts";
import { idFor } from "./seed.ts";
import { openTestDb, type TestDb } from "./test-db.ts";

const migration = fileURLToPath(new URL("../../migrations/0018_report_view.sql", import.meta.url));

let test: TestDb;

const newTenant = (serial: number, modules: readonly "pos"[]) => ({
  tenantId: idFor<"Tenant">(serial, 0),
  name: `Shop ${serial}`,
  currency: "PHP",
  store: {
    id: idFor<"Store">(serial, 1),
    name: "Main",
    timezone: parseTimeZone("Asia/Manila"),
    dayCutoff: parseLocalTime(240),
  },
  modules,
  pos: {
    standardPriceListId: idFor<"PriceList">(serial, 6),
    counterChannelId: idFor<"Channel">(serial, 7),
    cashTenderTypeId: idFor<"TenderType">(serial, 9),
  },
  manager: {
    partyId: idFor<"Staff">(serial, 2),
    name: "Ana Reyes",
    roleId: idFor<"Role">(serial, 3),
    login: {
      id: idFor<"Login">(serial, 4),
      accountId: idFor<"Account">(serial, 5),
      email: `owner-${serial}@example.com`,
      passwordHash: `hash-${serial}`,
    },
  },
});

beforeAll(async () => {
  test = await openTestDb();
});

afterAll(async () => {
  await test.close();
});

// -----
// A real database migrates as a user that owns the tables through `elise_owner`
// and does not bypass row-level security, so the test migrates as one too.
// -----
describe("the report.view migration", () => {
  it("adds the permission to existing Manager roles of tenants with the POS, and to no other role", async () => {
    await createTenant(test.db, newTenant(1, ["pos"]));
    await createTenant(test.db, newTenant(2, []));
    await test.db.execute(sql`update access_roles set permissions = array_remove(permissions, 'report.view')`);
    await test.db.execute(sql`
      insert into access_roles (tenant_id, id, name, permissions)
      values (${idFor<"Tenant">(1, 0)}, ${idFor<"Role">(1, 9)}, 'Cashier', '{}')`);
    await test.db.execute(sql`create role migrator nologin nosuperuser nobypassrls`);
    await test.db.execute(sql`grant elise_owner to migrator`);
    await test.db.execute(sql`set role migrator`);
    for (const statement of (await readFile(migration, "utf8")).split("--> statement-breakpoint")) {
      await test.db.execute(sql.raw(statement));
    }
    await test.asOwner();

    const roles = await test.db.execute(sql`
      select tenant_id, name, 'report.view' = any(permissions) as sees from access_roles order by tenant_id, name`);
    expect(roles.rows).toEqual([
      { tenant_id: idFor<"Tenant">(1, 0), name: "Cashier", sees: false },
      { tenant_id: idFor<"Tenant">(1, 0), name: "Manager", sees: true },
      { tenant_id: idFor<"Tenant">(2, 0), name: "Manager", sees: false },
    ]);
  });
});
