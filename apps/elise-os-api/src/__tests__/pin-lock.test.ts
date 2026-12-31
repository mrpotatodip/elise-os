import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { openTestApp, type TestApp } from "./harness.ts";
import {
  addStaff,
  deviceHeaders,
  NOT_FOUND,
  pair,
  PIN,
  send,
  sessionAt,
  signedIn,
  signInAt,
  type Manager,
  type Tenant,
  type Terminal,
} from "./terminal-harness.ts";

let test: TestApp;
let acme: Tenant;
let manager: Manager;
let till: Terminal;

const WRONG = { status: 401, body: { data: null, error: { code: "WRONG_PIN" } } };
const LOCKED = { status: 423, body: { data: null, error: { code: "PIN_LOCKED" } } };
const SIGNED_IN = { status: 201 };

const wrongTries = async (staffId: string, times: number) => {
  const answers = [];
  for (let tried = 0; tried < times; tried += 1) answers.push(await signInAt(test, till, staffId, "0000"));
  return answers;
};

const locked = async (name: string) => {
  const staffId = await addStaff(manager, acme, name, [acme.storeId]);
  await wrongTries(staffId, 5);
  return staffId;
};

const unlockAt = (staffId: string, session: string) =>
  send(test, "DELETE", `/terminal/staff/${staffId}/pin-lock`, undefined, deviceHeaders(till, session));

beforeAll(async () => {
  test = await openTestApp();
  acme = await test.addTenant("Acme", "acme@example.com");
  manager = await signedIn(test, acme, "acme@example.com");
  till = await pair(test, manager, acme.storeId, "T1");
  await manager.call("PUT", `/staff/${acme.managerId}/pin`, { pin: PIN });
});

afterAll(async () => {
  await test.close();
});

describe("wrong staff PIN tries at the API", () => {
  it("lock the staff member on the fifth, so the right PIN is refused too", async () => {
    const staffId = await addStaff(manager, acme, "Cora", [acme.storeId]);
    expect(await wrongTries(staffId, 5)).toMatchObject([WRONG, WRONG, WRONG, WRONG, LOCKED]);
    expect(await signInAt(test, till, staffId)).toMatchObject(LOCKED);
  });

  it("start again after a right PIN", async () => {
    const staffId = await addStaff(manager, acme, "Cy", [acme.storeId]);
    await wrongTries(staffId, 4);
    expect(await signInAt(test, till, staffId)).toMatchObject(SIGNED_IN);
    await wrongTries(staffId, 4);
    expect(await signInAt(test, till, staffId)).toMatchObject(SIGNED_IN);
  });
});

describe("unlocking a staff PIN", () => {
  it("is done on the dashboard, and by setting a new PIN", async () => {
    const [first, second] = [await locked("Dee"), await locked("Eli")];
    expect((await manager.call("DELETE", `/staff/${first}/pin-lock`)).status).toBe(200);
    expect((await manager.call("PUT", `/staff/${second}/pin`, { pin: PIN })).status).toBe(200);
    expect(await signInAt(test, till, first)).toMatchObject(SIGNED_IN);
    expect(await signInAt(test, till, second)).toMatchObject(SIGNED_IN);
  });

  it("is done at a terminal by a manager, never for themselves", async () => {
    const staffId = await locked("Fay");
    const session = await sessionAt(test, till, acme.managerId);
    expect(await unlockAt(acme.managerId, session)).toMatchObject({ status: 403 });
    expect((await unlockAt(staffId, session)).status).toBe(200);
    expect(await signInAt(test, till, staffId)).toMatchObject(SIGNED_IN);
  });

  it("is refused to a manager who holds less than the locked staff member", async () => {
    const staffId = await addStaff(manager, acme, "Gil", [acme.storeId]);
    const lead = test.deps.newId<"Role">();
    await test.query(sql`insert into access_roles (tenant_id, id, name, permissions)
      values (${acme.tenantId}, ${lead}, 'Lead', array['staff.manage'])`);
    const junior = await addStaff(manager, acme, "Jun", [acme.storeId]);
    await test.query(sql`update party_staff set role_id = ${lead} where party_id = ${junior}`);
    const session = await sessionAt(test, till, junior);
    await wrongTries(staffId, 5);
    expect(await unlockAt(staffId, session)).toMatchObject({
      status: 403,
      body: { error: { code: "PERMISSION_NOT_HELD" } },
    });
    expect(await signInAt(test, till, staffId)).toMatchObject(LOCKED);
  });

  it("answers not found for another tenant's staff", async () => {
    const other = await test.addTenant("Other", "other@example.com");
    expect(await manager.call("DELETE", `/staff/${other.managerId}/pin-lock`)).toEqual(NOT_FOUND);
    const session = await sessionAt(test, till, acme.managerId);
    expect(await unlockAt(other.managerId, session)).toEqual(NOT_FOUND);
  });
});
