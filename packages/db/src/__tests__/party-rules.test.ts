import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { withTenant } from "../with-tenant.ts";
import { seedTenant, type SeededTenant } from "./seed.ts";
import { openTestDb, type TestDb } from "./test-db.ts";

let test: TestDb;
let acme: SeededTenant;

beforeAll(async () => {
  test = await openTestDb();
  acme = await seedTenant(test, 1);
  await test.asApp();
});

afterAll(async () => {
  await test.close();
});

describe("a party's kind", () => {
  it("is refused a change by the database", async () => {
    const scope = { tenantId: acme.tenantId, storeIds: null, staffId: null, terminalId: null };
    const changed = withTenant(test.db, scope, (tx) => tx.execute(sql`update parties set kind = 'organisation'`)).then(
      () => "no error",
      (error: Error) => (error.cause instanceof Error ? error.cause.message : error.message),
    );
    expect(await changed).toBe("a party's kind never changes");
  });
});
