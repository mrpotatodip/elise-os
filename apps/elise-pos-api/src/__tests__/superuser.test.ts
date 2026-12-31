import { setSuperuser } from "@repo/db";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { openTestApp, type TestApp } from "./harness.ts";

let test: TestApp;
let acme: Awaited<ReturnType<TestApp["addTenant"]>>;
let harbour: Awaited<ReturnType<TestApp["addTenant"]>>;

const NOT_FOUND = { status: 404, body: { data: null, error: { code: "NOT_FOUND", message: "Not found" } } };

beforeAll(async () => {
  test = await openTestApp();
  harbour = await test.addTenant("Harbour", "harbour@example.com", ["pos", "golf"]);
  acme = await test.addTenant("Acme", "root@example.com", []);
  await setSuperuser(test.db, "root@example.com", true);
});

afterAll(async () => {
  await test.close();
});

describe("GET /platform/tenants", () => {
  it("answers a superuser every tenant by name, with the modules on and the permission roles", async () => {
    const superuser = await test.signIn("root@example.com");
    expect(await superuser.call("GET", "/platform/tenants")).toEqual({
      status: 200,
      body: {
        data: [
          { id: acme.tenantId, name: "Acme", modules: [], roles: ["Manager"] },
          { id: harbour.tenantId, name: "Harbour", modules: ["golf", "pos"], roles: ["Manager"] },
        ],
        error: null,
      },
    });
  });

  it("is not found for a manager who is not a superuser, and for nobody signed in", async () => {
    const manager = await test.signIn("harbour@example.com");
    await manager.call("PUT", "/me/tenant", { tenantId: harbour.tenantId });
    expect(await manager.call("GET", "/platform/tenants")).toEqual(NOT_FOUND);
    const anonymous = await test.app.request("/platform/tenants");
    expect({ status: anonymous.status, body: await anonymous.json() }).toEqual(NOT_FOUND);
  });

  it("is not found from the moment the right is revoked", async () => {
    await test.addTenant("Leaving", "leaving@example.com");
    await setSuperuser(test.db, "leaving@example.com", true);
    const session = await test.signIn("leaving@example.com");
    expect(await session.call("GET", "/platform/tenants")).toMatchObject({ status: 200 });
    await setSuperuser(test.db, "leaving@example.com", false);
    expect(await session.call("GET", "/platform/tenants")).toEqual(NOT_FOUND);
  });
});

describe("GET /me", () => {
  it.each([
    ["root@example.com", true],
    ["harbour@example.com", false],
  ])("says whether %s is a superuser", async (email, superuser) => {
    const session = await test.signIn(email);
    expect(await session.call("GET", "/me")).toMatchObject({ body: { data: { superuser } } });
  });
});

describe("with no platform connection configured", () => {
  it("finds no platform route and no superuser, and serves the rest", async () => {
    const bare = await openTestApp(undefined, undefined, { platformDb: null });
    const tenant = await bare.addTenant("Bare", "bare@example.com");
    await setSuperuser(bare.db, "bare@example.com", true);
    const session = await bare.signIn("bare@example.com");
    expect(await session.call("GET", "/platform/tenants")).toEqual(NOT_FOUND);
    expect(await session.call("GET", "/me")).toMatchObject({ status: 200, body: { data: { superuser: false } } });
    await session.call("PUT", "/me/tenant", { tenantId: tenant.tenantId });
    expect(await session.call("GET", "/stores")).toMatchObject({ status: 200 });
    await bare.close();
  });
});
