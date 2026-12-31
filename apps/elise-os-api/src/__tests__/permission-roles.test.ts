import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { z } from "zod";

import { openTestApp, type TestApp } from "./harness.ts";

const RoleAnswerSchema = z.object({ data: z.object({ id: z.uuid() }) });

let test: TestApp;

beforeAll(async () => {
  test = await openTestApp();
});

afterAll(async () => {
  await test.close();
});

const signedIn = async (email: string) => {
  const tenant = await test.addTenant(email, email);
  const session = await test.signIn(email);
  await session.call("PUT", "/me/tenant", { tenantId: tenant.tenantId });
  const addRole = async (name: string, permissions: string[]) =>
    RoleAnswerSchema.parse((await session.call("POST", "/permission-roles", { name, permissions })).body).data.id;
  return { tenant, session, addRole };
};

const FORBIDDEN_GRANT = { status: 403, body: { data: null, error: { code: "PERMISSION_NOT_HELD" } } };

// -----
// A signed-in staff member who holds `staff.manage` and `price.open` only, after
// making the roles they are about to change.
// -----
const supervised = async (email: string) => {
  const { tenant, session, addRole } = await signedIn(email);
  const boss = await addRole("Boss", ["price.manage"]);
  const clerk = await addRole("Clerk", ["price.open"]);
  await test.query(sql`update access_roles set permissions = '{staff.manage,price.open}'
    where tenant_id = ${tenant.tenantId} and id = ${tenant.roleId}`);
  const roles = async () => (await session.call("GET", "/permission-roles")).body;
  return { session, boss, clerk, roles };
};

describe("changing a permission role", () => {
  it("renames it and changes its permissions", async () => {
    const { session, addRole } = await signedIn("edit@example.com");
    const id = await addRole("Cashier", ["price.open"]);
    const changed = { id, name: "Senior cashier", permissions: ["price.open", "tender.manage"] };
    const body = { name: changed.name, permissions: changed.permissions };
    expect(await session.call("PATCH", `/permission-roles/${id}`, body)).toMatchObject({
      status: 200,
      body: { data: changed, error: null },
    });
    expect(await session.call("GET", "/permission-roles")).toMatchObject({
      body: { data: [{ name: "Manager" }, changed] },
    });
  });
});

describe("a permission role change", () => {
  it("decides the staff member's next request", async () => {
    const { tenant, session } = await signedIn("next@example.com");
    const list = { name: "Promo", priority: 2 };
    const permissions = ["staff.manage"];
    expect((await session.call("PATCH", `/permission-roles/${tenant.roleId}`, { permissions })).status).toBe(200);
    expect(await session.call("POST", "/pos/price-lists", list)).toMatchObject({
      status: 403,
      body: { error: { code: "FORBIDDEN" } },
    });
  });

  it("is refused for a name another role has", async () => {
    const { session, addRole } = await signedIn("taken@example.com");
    const id = await addRole("Cashier", []);
    expect(await session.call("PATCH", `/permission-roles/${id}`, { name: "Manager" })).toMatchObject({
      status: 409,
      body: { error: { code: "ROLE_NAME_TAKEN" } },
    });
  });

  it("finds no role of another tenant", async () => {
    const { tenant: other } = await signedIn("theirs@example.com");
    const { session } = await signedIn("ours@example.com");
    expect(await session.call("PATCH", `/permission-roles/${other.roleId}`, { name: "Mine" })).toMatchObject({
      status: 404,
      body: { error: { code: "NOT_FOUND" } },
    });
  });

  it("needs the staff permission", async () => {
    const { tenant, session } = await signedIn("nostaff@example.com");
    await test.query(sql`update access_roles set permissions = '{}' where tenant_id = ${tenant.tenantId}`);
    expect(await session.call("PATCH", `/permission-roles/${tenant.roleId}`, { name: "Mine" })).toMatchObject({
      status: 403,
      body: { error: { code: "FORBIDDEN" } },
    });
  });
});

describe("a manager who holds less than a permission role", () => {
  it.each([[{ name: "Renamed" }], [{ permissions: [] }]])("cannot change it with %j", async (body) => {
    const { session, boss, roles } = await supervised(`${Object.keys(body).join()}@example.com`);
    const before = await roles();
    expect(await session.call("PATCH", `/permission-roles/${boss}`, body)).toMatchObject(FORBIDDEN_GRANT);
    expect(await roles()).toEqual(before);
  });

  it.each([["price.manage"], ["made.up"]])("cannot add %s to a role", async (permission) => {
    const { session, clerk, roles } = await supervised(`add-${permission}@example.com`);
    const before = await roles();
    const body = { permissions: ["price.open", permission] };
    expect(await session.call("PATCH", `/permission-roles/${clerk}`, body)).toMatchObject(FORBIDDEN_GRANT);
    expect(await roles()).toEqual(before);
  });
});
