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

const scopeOf = () => ({ tenantId: club.tenantId, storeIds: null, staffId: null, terminalId: null });
const ofClub = () => eq(posOrders.tenantId, club.tenantId);

describe("a closed order", () => {
  it.each(["paid", "void"] as const)("takes no new line from elise_app when it is %s", async (status) => {
    const added = withTenant(test.db, scopeOf(), async (tx) => {
      const [line] = await tx.select().from(posOrderLines).where(eq(posOrderLines.tenantId, club.tenantId));
      if (line === undefined) throw new Error("The seed has no order line");
      await tx.update(posOrders).set({ status }).where(ofClub());
      await tx.insert(posOrderLines).values({ ...line, id: "0185acf7-5000-7000-8000-00000000abcd" });
    });
    await expect(added).rejects.toMatchObject({ cause: { message: "A paid or void order takes no new line" } });
  });

  it.each([
    ["paid", { status: "open" }],
    ["paid", { version: 9 }],
    ["void", { status: "open" }],
  ] as const)("never changes once %s: %o is refused", async (status, change) => {
    const changed = withTenant(test.db, scopeOf(), async (tx) => {
      await tx.update(posOrders).set({ status }).where(ofClub());
      await tx.update(posOrders).set(change).where(ofClub());
    });
    await expect(changed).rejects.toMatchObject({ cause: { message: "A paid or void order never changes" } });
  });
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
