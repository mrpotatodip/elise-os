import { parseLocalTime, parseTimeZone } from "@repo/core";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { createTenant } from "../create-tenant.ts";
import { tenants, tenantStoreHolidays, tenantStores } from "../schema/index.ts";
import { withTenant } from "../with-tenant.ts";
import { idFor } from "./seed.ts";
import { openTestDb, type TestDb } from "./test-db.ts";

let test: TestDb;

const newTenant = (serial: number) => ({
  tenantId: idFor<"Tenant">(serial, 0),
  name: "Harbour Shop",
  currency: "PHP",
  store: {
    id: idFor<"Store">(serial, 1),
    name: "Main",
    timezone: parseTimeZone("Asia/Manila"),
    dayCutoff: parseLocalTime(240),
  },
});

beforeAll(async () => {
  test = await openTestDb();
});

afterAll(async () => {
  await test.close();
});

describe("createTenant", () => {
  it("makes a tenant and one store with its timezone and cut-off, and no holiday", async () => {
    const { tenantId, store } = newTenant(3);
    await createTenant(test.db, newTenant(3));
    await test.asApp();
    const seen = await withTenant(
      test.db,
      { tenantId, storeIds: null, staffId: null, terminalId: null },
      async (tx) => ({
        tenants: await tx.select({ id: tenants.id, name: tenants.name, currency: tenants.currency }).from(tenants),
        stores: await tx.select().from(tenantStores),
        holidays: await tx.select().from(tenantStoreHolidays),
      }),
    );
    await test.asOwner();
    expect(seen).toEqual({
      tenants: [{ id: tenantId, name: "Harbour Shop", currency: "PHP" }],
      stores: [
        { tenantId, id: store.id, name: "Main", timezone: "Asia/Manila", dayCutoffMinutes: 240, archived: false },
      ],
      holidays: [],
    });
  });

  it("is refused on an elise_app connection", async () => {
    await test.db.execute(sql`set session authorization elise_app`);
    const refused = await createTenant(test.db, newTenant(4)).then(
      () => "created",
      (error: Error) => (error.cause instanceof Error ? error.cause.message : error.message),
    );
    await test.db.execute(sql`reset session authorization`);
    expect(refused).toBe('permission denied to set role "elise_platform"');
  });
});
