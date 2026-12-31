import { setSuperuser } from "@repo/db";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { openTestApp, type TestApp } from "./harness.ts";
import { addStaff, deviceHeaders, NOT_FOUND, pair, send, sessionAt, signedIn } from "./terminal-harness.ts";

let test: TestApp;
let superuser: Awaited<ReturnType<TestApp["signIn"]>>;
let superuserLoginId: string;

const DONE = { status: 200, body: { data: { ok: true }, error: null } };

beforeAll(async () => {
  test = await openTestApp();
  superuserLoginId = (await test.addTenant("Root", "root@example.com")).loginId;
  await setSuperuser(test.db, "root@example.com", true);
  superuser = await test.signIn("root@example.com");
});

afterAll(async () => {
  await test.close();
});

const path = (tenantId: string, module: string) => `/platform/tenants/${tenantId}/modules/${module}`;

const switchOn = (tenantId: string, module: string, role = "Manager") =>
  superuser.call("PUT", path(tenantId, module), { on: true, role });

const switchOff = (tenantId: string, module: string) => superuser.call("PUT", path(tenantId, module), { on: false });

const modulesOf = async (tenantId: string) => {
  const rows = await test.query(
    sql`select module from tenant_modules where tenant_id = ${tenantId} and enabled order by module`,
  );
  return rows.map((row) => row["module"]);
};

const writtenTo = async (tenantId: string) => {
  const rows = await test.query(sql`select count(*)::int as count from audit_log where tenant_id = ${tenantId}`);
  return rows[0]?.["count"];
};

describe("PUT /platform/tenants/:tenantId/modules/:module", () => {
  it("switches a module on with the role that receives its permissions, and runs its setup", async () => {
    const tenant = await test.addTenant("Bare", "bare@example.com", []);
    const manager = await signedIn(test, tenant, "bare@example.com");

    expect(await switchOn(tenant.tenantId, "pos")).toEqual(DONE);

    expect(await manager.call("GET", "/me")).toMatchObject({
      body: { data: { modules: ["pos"], permissions: expect.arrayContaining(["price.manage"]) } },
    });
    expect(await manager.call("GET", "/pos/price-lists")).toMatchObject({
      status: 200,
      body: { data: [expect.objectContaining({ standard: true })] },
    });
  });

  it("switches a module off and keeps its data", async () => {
    const tenant = await test.addTenant("Golfers", "golfers@example.com", ["pos", "golf"]);
    const manager = await signedIn(test, tenant, "golfers@example.com");
    await manager.call("POST", "/golf/caddies", { name: "Ben Cruz", number: "7" });

    expect(await switchOff(tenant.tenantId, "golf")).toEqual(DONE);
    expect(await manager.call("GET", "/golf/caddies")).toMatchObject({ body: { error: { code: "MODULE_OFF" } } });

    await switchOn(tenant.tenantId, "golf");
    expect(await manager.call("GET", "/golf/caddies")).toMatchObject({
      body: { data: [expect.objectContaining({ number: "7" })] },
    });
  });

  it.each([
    ["a needed module is off", [], "golf", { on: true, role: "Manager" }, "golf needs pos, which is not listed"],
    ["no role is named", ["pos"], "golf", { on: true }, "name the role that receives its permissions, one of: Manager"],
    ["the role is unknown", ["pos"], "golf", { on: true, role: "Owner" }, "there is no role Owner, only: Manager"],
    ["another module needs it", ["pos", "golf"], "pos", { on: false }, "golf needs pos, which is not listed"],
  ] as const)("refuses when %s, in the command's words, and writes nothing", async (name, on, module, body, words) => {
    const tenant = await test.addTenant(name, `${module}-${name.replaceAll(" ", "-")}@example.com`, [...on]);
    const written = await writtenTo(tenant.tenantId);

    expect(await superuser.call("PUT", path(tenant.tenantId, module), { ...body })).toEqual({
      status: 409,
      body: {
        data: null,
        error: { code: "SWITCH_REFUSED", message: `Cannot switch ${module} ${body.on ? "on" : "off"}: ${words}` },
      },
    });
    expect(await writtenTo(tenant.tenantId)).toBe(written);
  });

  it("refuses to switch a module off while it has unfinished work, and lists it", async () => {
    const tenant = await test.addTenant("Trading", "trading@example.com");
    const manager = await signedIn(test, tenant, "trading@example.com");
    const staffId = await addStaff(manager, tenant, "Cashier", null);
    const terminal = await pair(test, manager, tenant.storeId, "FD1");
    const session = await sessionAt(test, terminal, staffId);
    const shift = { id: test.deps.newId(), openingFloat: 0 };
    const opened = await send(test, "POST", "/terminal/shifts", shift, deviceHeaders(terminal, session));
    expect(opened.status).toBe(201);
    const written = await writtenTo(tenant.tenantId);

    expect(await switchOff(tenant.tenantId, "pos")).toMatchObject({
      status: 409,
      body: { error: { message: "Cannot switch pos off: finish this first: open shift on terminal FD1" } },
    });
    expect(await writtenTo(tenant.tenantId)).toBe(written);
  });

  it("changes only the tenant it names", async () => {
    const named = await test.addTenant("Named", "named@example.com");
    const other = await test.addTenant("Other", "other@example.com");
    const written = await writtenTo(other.tenantId);

    await switchOn(named.tenantId, "golf");

    expect(await modulesOf(named.tenantId)).toEqual(["golf", "pos"]);
    expect(await modulesOf(other.tenantId)).toEqual(["pos"]);
    expect(await writtenTo(other.tenantId)).toBe(written);
  });

  it("records the superuser on every audit row the switch writes, and on no later one", async () => {
    const tenant = await test.addTenant("Audited", "audited@example.com", []);
    const manager = await signedIn(test, tenant, "audited@example.com");
    const last = await test.query(sql`select max(id)::int as id from audit_log`);
    const after = sql`tenant_id = ${tenant.tenantId} and id > ${last[0]?.["id"]}`;

    await switchOn(tenant.tenantId, "pos");

    const switched = await test.query(sql`select table_name, superuser_login_id from audit_log where ${after}`);
    expect(switched.map((row) => row["table_name"])).toEqual(
      expect.arrayContaining(["tenant_modules", "access_roles"]),
    );
    expect(new Set(switched.map((row) => row["superuser_login_id"]))).toEqual(new Set([superuserLoginId]));

    await manager.call("POST", "/terminals", { storeId: tenant.storeId, code: "FD9" });
    const later = await test.query(
      sql`select superuser_login_id from audit_log where ${after} and table_name = 'tenant_terminals'`,
    );
    expect(later).toEqual([{ superuser_login_id: null }]);
  });

  it.each([
    ["an unknown tenant", "01900000-0000-7000-8000-00000000dead", "golf"],
    ["an unknown module", null, "spa"],
  ])("answers not found for %s", async (name, tenantId, module) => {
    const tenant = await test.addTenant(name, `${module}-unknown@example.com`);
    expect(await superuser.call("PUT", path(tenantId ?? tenant.tenantId, module), { on: false })).toEqual(NOT_FOUND);
  });

  it.each(["constructor", "toString", "__proto__"])(
    "answers not found for %s, which every object carries, on or off",
    async (module) => {
      const tenant = await test.addTenant(module, `object-${module.toLowerCase()}@example.com`);
      const written = await writtenTo(tenant.tenantId);
      expect(await switchOff(tenant.tenantId, module)).toEqual(NOT_FOUND);
      expect(await switchOn(tenant.tenantId, module)).toEqual(NOT_FOUND);
      expect(await writtenTo(tenant.tenantId)).toBe(written);
    },
  );

  it("is not found for a manager switching their own tenant, and changes nothing", async () => {
    const tenant = await test.addTenant("Self", "self@example.com");
    const manager = await signedIn(test, tenant, "self@example.com");
    expect(await manager.call("PUT", path(tenant.tenantId, "golf"), { on: true, role: "Manager" })).toEqual(NOT_FOUND);
    expect(await modulesOf(tenant.tenantId)).toEqual(["pos"]);
  });
});
