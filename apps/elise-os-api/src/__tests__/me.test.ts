import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { openTestApp, type TestApp } from "./harness.ts";

let test: TestApp;

beforeAll(async () => {
  test = await openTestApp();
});

afterAll(async () => {
  await test.close();
});

describe("GET /me", () => {
  it("lists every tenant where the login holds an active staff role", async () => {
    const acme = await test.addTenant("Acme", "two@example.com");
    const harbour = await test.addTenant("Harbour", "two@example.com");
    await test.addTenant("Someone else", "other@example.com");
    const session = await test.signIn("two@example.com");
    expect(await session.call("GET", "/me")).toEqual({
      status: 200,
      body: {
        data: {
          login: { id: acme.loginId, email: "two@example.com", name: "Manager" },
          tenants: [
            { id: acme.tenantId, name: "Acme" },
            { id: harbour.tenantId, name: "Harbour" },
          ],
          tenantId: null,
          permissions: [],
          modules: [],
          allStores: false,
          superuser: false,
        },
        error: null,
      },
    });
  });

  it("answers the staff role's permissions and the modules that are on for the picked tenant only", async () => {
    const shop = await test.addTenant("Shop", "picker@example.com");
    const kiosk = await test.addTenant("Kiosk", "picker@example.com");
    await test.query(
      sql`update access_roles set permissions = '{staff.manage,price.manage}' where tenant_id = ${shop.tenantId}`,
    );
    await test.query(sql`update tenant_modules set enabled = false where tenant_id = ${kiosk.tenantId}`);
    const session = await test.signIn("picker@example.com");

    await session.call("PUT", "/me/tenant", { tenantId: shop.tenantId });
    expect(await session.call("GET", "/me")).toMatchObject({
      body: { data: { permissions: ["staff.manage", "price.manage"], modules: ["pos"] } },
    });

    await session.call("PUT", "/me/tenant", { tenantId: kiosk.tenantId });
    expect(await session.call("GET", "/me")).toMatchObject({ body: { data: { modules: [] } } });
  });

  it("lets the manager of a tenant without the POS use the core dashboard routes", async () => {
    const tenant = await test.addTenant("No till", "notill@example.com", []);
    const session = await test.signIn("notill@example.com");
    await session.call("PUT", "/me/tenant", { tenantId: tenant.tenantId });
    const paths = [
      "/me",
      "/stores",
      "/parties",
      "/customer-groups",
      "/staff",
      "/permission-roles",
      `/terminals?storeId=${tenant.storeId}`,
    ];
    const answered = await Promise.all(paths.map(async (path) => [path, (await session.call("GET", path)).status]));
    expect(answered).toEqual(paths.map((path) => [path, 200]));
  });

  it("says whether the staff role reaches every store", async () => {
    const tenant = await test.addTenant("Reach", "reach@example.com");
    const session = await test.signIn("reach@example.com");
    await session.call("PUT", "/me/tenant", { tenantId: tenant.tenantId });
    expect(await session.call("GET", "/me")).toMatchObject({ body: { data: { allStores: true, currency: "PHP" } } });

    await test.query(sql`update party_staff set store_ids = array[${tenant.storeId}::uuid]
      where tenant_id = ${tenant.tenantId}`);
    expect(await session.call("GET", "/me")).toMatchObject({ body: { data: { allStores: false } } });
  });

  it("lists none for a login with no active staff role, which reaches no tenant route", async () => {
    const ended = await test.addTenant("Closed", "ended@example.com");
    await test.query(
      sql`update party_staff set status = 'ended', ended_at = '2027-01-01Z' where tenant_id = ${ended.tenantId}`,
    );
    const session = await test.signIn("ended@example.com");
    const me = await session.call("GET", "/me");
    expect(me.body).toMatchObject({ data: { tenants: [] } });
    expect(await session.call("PUT", "/me/tenant", { tenantId: ended.tenantId })).toEqual({
      status: 404,
      body: { data: null, error: { code: "NOT_FOUND", message: "Not found" } },
    });
    expect(await session.call("GET", "/stores")).toMatchObject({
      status: 403,
      body: { data: null, error: { code: "NO_TENANT" } },
    });
  });

  it.each([
    ["a UUIDv4", "3f2b6c1e-9a4d-4f7b-8c2a-1d5e6f7a8b9c"],
    ["an uppercase UUIDv7", "0185ACF7-5000-7000-8000-00000000000A"],
  ])("refuses %s as a tenant ID", async (_, tenantId) => {
    await test.addTenant("Old IDs", "v4@example.com");
    const session = await test.signIn("v4@example.com");
    expect(await session.call("PUT", "/me/tenant", { tenantId })).toMatchObject({
      status: 400,
      body: { data: null, error: { code: "VALIDATION_ERROR" } },
    });
  });

  it("answers 401 in the envelope with no session", async () => {
    const res = await test.app.request("/me");
    expect({ status: res.status, body: await res.json() }).toEqual({
      status: 401,
      body: { data: null, error: { code: "UNAUTHORIZED", message: "Sign in first" } },
    });
  });
});
