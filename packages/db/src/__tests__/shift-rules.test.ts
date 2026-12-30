import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { posShifts } from "../schema/index.ts";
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

describe("a closed shift", () => {
  it("refuses an update from elise_app", async () => {
    const scope = { tenantId: club.tenantId, storeIds: null, staffId: null, terminalId: null };
    const changed = withTenant(test.db, scope, (tx) =>
      tx.update(posShifts).set({ closeReason: "Rewritten" }).where(eq(posShifts.id, club.closedShiftId)),
    );
    await expect(changed).rejects.toMatchObject({ cause: { message: "A closed shift never changes" } });
  });
});
