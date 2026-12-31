// @vitest-environment node
// -----
// A Worker runs the proxy. The default environment is a browser, which drops
// `cookie`, `origin` and `set-cookie`, so no test of them would mean anything.
// -----
import { describe, expect, it } from "vitest";

import { forwardToApi } from "../api/dashboard-proxy.ts";

const apiThatRecords = () => {
  const received: Request[] = [];
  const api = {
    fetch: async (request: Request) => {
      received.push(request);
      return Response.json({ data: { ok: true }, error: null }, { status: 201 });
    },
  };
  return { api, received };
};

const from = (path: string, init: RequestInit = {}) => new Request(`https://dashboard.test${path}`, init);

describe("the dashboard's way to the API", () => {
  it.each([
    ["POST", "/api/auth/sign-in/email"],
    ["POST", "/api/auth/sign-out"],
    ["POST", "/api/invites/acceptance"],
    ["GET", "/api/me"],
    ["PUT", "/api/me/tenant"],
    ["GET", "/api/stores"],
    ["PUT", "/api/stores/s1/holidays/2027-01-01"],
    ["PATCH", "/api/staff/s1"],
    ["DELETE", "/api/staff/s1/pin-lock"],
    ["GET", "/api/parties?q=an"],
    ["POST", "/api/customers"],
    ["PATCH", "/api/customer-groups/g1"],
    ["GET", "/api/permission-roles"],
    ["POST", "/api/terminals"],
    ["GET", "/api/pos/price-lists"],
    ["GET", "/api/golf/outlets?storeId=s1"],
    ["PUT", "/api/golf/outlets/terminals/t1"],
    ["GET", "/api/platform/tenants"],
    ["PUT", "/api/platform/tenants/t1/modules/golf"],
  ])(
    "forwards the dashboard's %s %s with the session cookie and origin, and no device credential",
    async (method, path) => {
      const { api, received } = apiThatRecords();
      const headers = { cookie: "session=1", origin: "https://dashboard.test", "content-type": "application/json" };
      const request = from(path, {
        method,
        headers: { ...headers, authorization: "Bearer abc", "x-staff-session": "s1" },
        body: method === "GET" ? null : "{}",
      });
      const response = await forwardToApi(api, request);

      expect(response.status).toBe(201);
      expect(response.headers.get("cache-control")).toBe("no-store");
      const [sent] = received;
      expect(sent?.method).toBe(method);
      expect(sent && `/api${new URL(sent.url).pathname}${new URL(sent.url).search}`).toBe(path);
      expect(sent && Object.fromEntries(sent.headers)).toEqual(headers);
    },
  );

  it("forwards the dashboard routes of every module it is given", async () => {
    const { api, received } = apiThatRecords();
    const response = await forwardToApi(api, from("/api/fake/ping"), ["pos", "fake"]);
    expect(response.status).toBe(201);
    expect(received.map((request) => new URL(request.url).pathname)).toEqual(["/fake/ping"]);
  });

  it("answers with the session cookie the API sets", async () => {
    const api = {
      fetch: async () => new Response("{}", { headers: { "set-cookie": "session=1; HttpOnly" } }),
    };
    const headers = { origin: "https://dashboard.test" };
    const request = from("/api/auth/sign-in/email", { method: "POST", headers, body: "{}" });
    const response = await forwardToApi(api, request);
    expect(response.headers.getSetCookie()).toEqual(["session=1; HttpOnly"]);
  });

  const otherOrigins: [string, Record<string, string>][] = [
    ["another site's", { origin: "https://other.test" }],
    ["a sibling subdomain's", { origin: "https://evil.dashboard.test" }],
    ["an opaque", { origin: "null" }],
    ["no", {}],
  ];

  it.each(otherOrigins)("refuses a dashboard write with %s origin, and sends the API nothing", async (_, headers) => {
    const { api, received } = apiThatRecords();
    const request = from("/api/staff/s1", { method: "PATCH", headers, body: "{}" });
    const response = await forwardToApi(api, request);
    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({
      data: null,
      error: { code: "ORIGIN_NOT_ALLOWED", message: "This request did not come from this app" },
    });
    expect(received).toEqual([]);
  });

  it("refuses a module switch from another origin, and sends the API nothing", async () => {
    const { api, received } = apiThatRecords();
    const request = from("/api/platform/tenants/t1/modules/golf", {
      method: "PUT",
      headers: { origin: "https://other.test" },
      body: "{}",
    });
    expect((await forwardToApi(api, request)).status).toBe(403);
    expect(received).toEqual([]);
  });

  it("forwards a dashboard read with no origin", async () => {
    const { api, received } = apiThatRecords();
    await forwardToApi(api, from("/api/staff"));
    expect(received).toHaveLength(1);
  });

  it.each([
    "/api/auth/sign-up/email",
    "/api/staffing",
    "/api/me/../health",
    "/api/health",
    "/api/pairings",
    "/api/terminal/sync",
  ])("answers not found for %s, and sends the API nothing", async (path) => {
    const { api, received } = apiThatRecords();
    const response = await forwardToApi(api, from(path));
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ data: null, error: { code: "NOT_FOUND", message: "Not found" } });
    expect(received).toEqual([]);
  });
});
