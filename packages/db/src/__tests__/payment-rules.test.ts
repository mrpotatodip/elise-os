import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { orderHasAllocation } from "../payments.ts";
import { withTenant } from "../with-tenant.ts";
import { idFor, seedTenant, type SeededTenant } from "./seed.ts";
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

describe("an order", () => {
  it("is known to have an allocation once money is on it", async () => {
    const scope = { tenantId: club.tenantId, storeIds: null, staffId: null, terminalId: null };
    const has = (orderId: string) => withTenant(test.db, scope, (tx) => orderHasAllocation(tx, club.tenantId, orderId));
    expect(await has(idFor<"Order">(1, 31))).toBe(true);
    expect(await has(idFor<"Order">(1, 999))).toBe(false);
  });
});
