import { MODULE_NAMES } from "@repo/modules";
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

describe("the database's check on module names", () => {
  it("allows the names of the module list, and no other", async () => {
    const { rows } = await test.db.execute<{ definition: string }>(
      sql`select pg_get_constraintdef(oid) as definition from pg_constraint where conname = 'tenant_modules_module'`,
    );
    const allowed = [...String(rows[0]?.definition).matchAll(/'([^']*)'/gu)].map((match) => match[1]);
    expect(allowed.toSorted()).toEqual(MODULE_NAMES.toSorted());
  });
});
