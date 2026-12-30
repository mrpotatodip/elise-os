import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { posOrderLines, posOrders } from "../schema/index.ts";
import { withTenant } from "../with-tenant.ts";
import { seedTenant, type SeededTenant } from "./seed.ts";
import { openTestDb, type TestDb } from "./test-db.ts";

let test: TestDb;
let club: SeededTenant;

beforeAll(async () => {
  test = await openTestDb();
  club = await seedTenant(test, 1);
  await test.asApp();
});

afterAll(async () => {
  await test.close();
});

describe("a line of a closed order", () => {
  it.each(["paid", "void"] as const)("refuses an update from elise_app when the order is %s", async (status) => {
    const scope = { tenantId: club.tenantId, storeIds: null, staffId: null, terminalId: null };
    const changed = withTenant(test.db, scope, async (tx) => {
      await tx.update(posOrders).set({ status }).where(eq(posOrders.tenantId, club.tenantId));
      await tx.update(posOrderLines).set({ note: "Rewritten" }).where(eq(posOrderLines.tenantId, club.tenantId));
    });
    await expect(changed).rejects.toMatchObject({ cause: { message: "A line of a paid or void order never changes" } });
  });
});
