// @vitest-environment node
// -----
// A Worker runs the proxy. The default environment is a browser, which drops
// `cookie`, `origin` and `set-cookie`, so no test of them would mean anything.
// -----
import { describe, expect, it } from "vitest";

import { forwardToApi } from "../api/terminal-proxy.ts";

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

const from = (path: string, init: RequestInit = {}) => new Request(`https://terminal.test${path}`, init);

describe("the web app's way to the API", () => {
  it("forwards a terminal request with its credential, staff session and body, and answers the API's answer", async () => {
    const { api, received } = apiThatRecords();
    const headers = { authorization: "Bearer abc", "x-staff-session": "s1", "content-type": "application/json" };
    const request = from("/api/terminal/session", {
      method: "POST",
      headers: { ...headers, cookie: "other=1" },
      body: '{"pin":"4821"}',
    });
    const response = await forwardToApi(api, request);

    expect(response.status).toBe(201);
    expect(response.headers.get("cache-control")).toBe("no-store");
    const [sent] = received;
    expect(sent?.method).toBe("POST");
    expect(sent && new URL(sent.url).pathname).toBe("/terminal/session");
    expect(sent && Object.fromEntries(sent.headers)).toEqual(headers);
    expect(await sent?.text()).toBe('{"pin":"4821"}');
  });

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
      const headers = { cookie: "session=1", origin: "https://terminal.test", "content-type": "application/json" };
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
    const headers = { origin: "https://terminal.test" };
    const request = from("/api/auth/sign-in/email", { method: "POST", headers, body: "{}" });
    const response = await forwardToApi(api, request);
    expect(response.headers.getSetCookie()).toEqual(["session=1; HttpOnly"]);
  });

  const otherOrigins: [string, Record<string, string>][] = [
    ["another site's", { origin: "https://other.test" }],
    ["a sibling subdomain's", { origin: "https://evil.terminal.test" }],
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

  it("forwards a dashboard read, and a terminal write, with no origin", async () => {
    const { api, received } = apiThatRecords();
    await forwardToApi(api, from("/api/staff"));
    await forwardToApi(api, from("/api/terminal/sync", { method: "POST", body: "{}" }));
    expect(received).toHaveLength(2);
  });

  it.each(["/api/auth/sign-up/email", "/api/staffing", "/api/terminal/../health", "/api/me/../health", "/api/health"])(
    "answers not found for %s, and sends the API nothing",
    async (path) => {
      const { api, received } = apiThatRecords();
      const response = await forwardToApi(api, from(path));
      expect(response.status).toBe(404);
      expect(await response.json()).toEqual({ data: null, error: { code: "NOT_FOUND", message: "Not found" } });
      expect(received).toEqual([]);
    },
  );
});
