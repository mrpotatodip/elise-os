import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { NOW, openTestApp, type TestApp } from "./harness.ts";
import { addModuleRoutes } from "./module-routes.ts";

type Tenant = Awaited<ReturnType<TestApp["addTenant"]>>;

let test: TestApp;
let acme: Tenant;
let other: Tenant;

const NOT_FOUND = { status: 404, body: { data: null, error: { code: "NOT_FOUND", message: "Not found" } } };
const NO_TENANT = { status: 403, body: { data: null, error: { code: "NO_TENANT" } } };

const storeOf = (tenant: Tenant) => ({ id: tenant.storeId, name: `${tenant.name} main`, timezone: "Asia/Manila" });

const signedIn = async (tenant: Tenant, email: string) => {
  const session = await test.signIn(email);
  await session.call("PUT", "/me/tenant", { tenantId: tenant.tenantId });
  return session;
};

const staffStores = (tenant: Tenant) =>
  test.query(sql`select store_ids from party_staff where tenant_id = ${tenant.tenantId}`);

const auditOf = (tenant: Tenant) =>
  test.query(sql`
    select action, staff_id, terminal_id, before -> 'store_ids' as before, after -> 'store_ids' as after
    from audit_log where tenant_id = ${tenant.tenantId} and table_name = 'party_staff' order by id`);

const addStore = async (tenant: Tenant) => {
  const storeId = test.deps.newId<"Store">();
  await test.query(sql`
    insert into tenant_stores (tenant_id, id, name, timezone)
    values (${tenant.tenantId}, ${storeId}, 'Annex', 'Asia/Manila')`);
  await test.query(sql`
    insert into tenant_store_holidays (tenant_id, store_id, date, name)
    values (${tenant.tenantId}, ${storeId}, '2027-04-09', 'Day of Valor')`);
  return storeId;
};

beforeAll(async () => {
  test = await openTestApp(addModuleRoutes);
  acme = await test.addTenant("Acme", "acme@example.com");
  other = await test.addTenant("Other", "other@example.com");
});

afterAll(async () => {
  await test.close();
});

describe("a tenant session", () => {
  it("runs as the tenant it picked", async () => {
    const session = await signedIn(acme, "acme@example.com");
    expect(await session.call("GET", "/me")).toMatchObject({ body: { data: { tenantId: acme.tenantId } } });
    expect(await session.call("GET", "/stores")).toEqual({
      status: 200,
      body: { data: [storeOf(acme)], error: null },
    });
  });

  it("reaches no tenant route before a tenant is picked", async () => {
    const session = await test.signIn("acme@example.com");
    expect(await session.call("GET", "/stores")).toMatchObject(NO_TENANT);
  });

  it("keeps its tenant when a header or the query names another", async () => {
    const session = await signedIn(acme, "acme@example.com");
    const spoofed = await session.call("GET", `/stores?tenantId=${other.tenantId}`, undefined, {
      "x-tenant-id": other.tenantId,
      "x-elise-tenant": other.tenantId,
    });
    expect(spoofed.body).toEqual({ data: [storeOf(acme)], error: null });
  });

  it("keeps its tenant when a body names another", async () => {
    const session = await signedIn(acme, "acme@example.com");
    const path = `/pos-test/staff/${other.managerId}`;
    expect(await session.call("PUT", path, { tenantId: other.tenantId, storeIds: [acme.storeId] })).toEqual(NOT_FOUND);
    expect(await staffStores(other)).toEqual([{ store_ids: null }]);
  });

  it("ends at once when the staff role ends", async () => {
    const closed = await test.addTenant("Closing", "closing@example.com");
    const session = await signedIn(closed, "closing@example.com");
    await test.query(sql`
      update party_staff set status = 'ended', ended_at = ${new Date(NOW).toISOString()}
      where tenant_id = ${closed.tenantId}`);
    expect(await session.call("GET", "/stores")).toMatchObject(NO_TENANT);
  });
});

describe("another tenant's IDs answer not found", () => {
  it.each(["PUT /me/tenant", "GET /stores/:storeId"])("on %s", async (route) => {
    const session = await signedIn(acme, "acme@example.com");
    const answer =
      route === "PUT /me/tenant"
        ? await session.call("PUT", "/me/tenant", { tenantId: other.tenantId })
        : await session.call("GET", `/stores/${other.storeId}`);
    expect(answer).toEqual(NOT_FOUND);
  });

  it("and leave the session on its own tenant", async () => {
    const session = await signedIn(acme, "acme@example.com");
    await session.call("PUT", "/me/tenant", { tenantId: other.tenantId });
    expect((await session.call("GET", "/stores")).body).toEqual({ data: [storeOf(acme)], error: null });
  });

  it("an ID that is not a UUID is refused at the edge", async () => {
    const session = await signedIn(acme, "acme@example.com");
    expect(await session.call("GET", "/stores/nope")).toMatchObject({
      status: 400,
      body: { data: null, error: { code: "VALIDATION_ERROR" } },
    });
  });
});

describe("store scope", () => {
  it("is every store of the tenant for a staff role that lists none, with each store's holidays", async () => {
    const wide = await test.addTenant("Wide", "wide@example.com");
    const annex = await addStore(wide);
    const session = await signedIn(wide, "wide@example.com");
    expect((await session.call("GET", "/stores")).body).toEqual({
      data: [{ id: annex, name: "Annex", timezone: "Asia/Manila" }, storeOf(wide)],
      error: null,
    });
    expect((await session.call("GET", `/stores/${annex}`)).body).toEqual({
      data: {
        id: annex,
        name: "Annex",
        timezone: "Asia/Manila",
        dayCutoffMinutes: 0,
        holidays: [{ date: "2027-04-09", name: "Day of Valor" }],
      },
      error: null,
    });
  });

  it("is the stores on the staff role, and no other", async () => {
    const narrow = await test.addTenant("Narrow", "narrow@example.com");
    const annex = await addStore(narrow);
    await test.query(
      sql`update party_staff set store_ids = array[${annex}::uuid] where tenant_id = ${narrow.tenantId}`,
    );
    const session = await signedIn(narrow, "narrow@example.com");
    expect((await session.call("GET", "/stores")).body).toEqual({
      data: [{ id: annex, name: "Annex", timezone: "Asia/Manila" }],
      error: null,
    });
    expect(await session.call("GET", `/stores/${narrow.storeId}`)).toEqual(NOT_FOUND);
  });
});

describe("a module route", () => {
  it("answers in the envelope and touches no row while the module is off", async () => {
    const session = await signedIn(acme, "acme@example.com");
    const before = await auditOf(acme);
    expect(await session.call("PUT", `/golf-test/staff/${acme.managerId}`, { storeIds: [acme.storeId] })).toEqual({
      status: 403,
      body: { data: null, error: { code: "MODULE_OFF", message: "This module is off for the tenant" } },
    });
    expect(await staffStores(acme)).toEqual([{ store_ids: null }]);
    expect(await auditOf(acme)).toEqual(before);
  });
});

describe("a change to a staff role", () => {
  it("writes an audit row with who, when, before and after", async () => {
    const audited = await test.addTenant("Audited", "audited@example.com");
    const session = await signedIn(audited, "audited@example.com");
    const [clock] = await test.query(sql`select now()::text as started`);
    await session.call("PUT", `/pos-test/staff/${audited.managerId}`, { storeIds: [audited.storeId] });
    expect((await auditOf(audited)).at(-1)).toEqual({
      action: "update",
      staff_id: audited.managerId,
      terminal_id: null,
      before: null,
      after: [audited.storeId],
    });
    const timed = await test.query(sql`
      select count(*)::int as rows from audit_log
      where tenant_id = ${audited.tenantId} and at between ${String(clock?.["started"])}::timestamptz and now()`);
    expect(timed).toEqual([{ rows: 1 }]);
  });

  it("is rolled back, audit row and all, when the request fails", async () => {
    const failed = await test.addTenant("Failed", "failed@example.com");
    const session = await signedIn(failed, "failed@example.com");
    const before = await auditOf(failed);
    const answer = await session.call("PUT", `/pos-test/staff/${failed.managerId}`, {
      storeIds: [failed.storeId],
      fail: true,
    });
    expect(answer.status).toBe(500);
    expect(await staffStores(failed)).toEqual([{ store_ids: null }]);
    expect(await auditOf(failed)).toEqual(before);
  });
});
