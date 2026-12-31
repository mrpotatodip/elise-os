import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { createTenant } from "../create-tenant.ts";
import { isSuperuser, setSuperuser } from "../superusers.ts";
import { newTenant } from "./new-tenant.ts";
import { openTestDb, type TestDb } from "./test-db.ts";

let test: TestDb;

beforeAll(async () => {
  test = await openTestDb();
});

afterAll(async () => {
  await test.close();
});

const loginOf = async (serial: number) => {
  const tenant = newTenant(serial);
  const { loginId } = await createTenant(test.db, tenant);
  return { loginId, email: tenant.manager.login.email };
};

describe("setSuperuser", () => {
  it("grants by email in any letter case, once, and revokes", async () => {
    const { loginId, email } = await loginOf(1);
    expect(await isSuperuser(test.db, loginId)).toBe(false);

    expect(await setSuperuser(test.db, email.toUpperCase(), true)).toBe(true);
    expect(await setSuperuser(test.db, email, true)).toBe(true);
    expect(await isSuperuser(test.db, loginId)).toBe(true);

    expect(await setSuperuser(test.db, email, false)).toBe(true);
    expect(await isSuperuser(test.db, loginId)).toBe(false);
  });

  it("refuses an email no login has, and grants nobody", async () => {
    const { loginId } = await loginOf(2);
    expect(await setSuperuser(test.db, "nobody@example.com", true)).toBe(false);
    expect(await isSuperuser(test.db, loginId)).toBe(false);
  });
});
