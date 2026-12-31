// @vitest-environment node
// -----
// A Worker runs the proxy. The default environment is a browser, which drops
// `cookie`, so no test of it would mean anything.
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

describe("the terminal's way to the API", () => {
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

  it("forwards a terminal write with no origin", async () => {
    const { api, received } = apiThatRecords();
    await forwardToApi(api, from("/api/terminal/sync", { method: "POST", body: "{}" }));
    expect(received).toHaveLength(1);
  });

  it.each([
    "/api/auth/sign-in/email",
    "/api/me",
    "/api/staff",
    "/api/terminals",
    "/api/platform/tenants",
    "/api/golf/outlets",
    "/api/terminal/../health",
    "/api/health",
  ])("answers not found for %s, and sends the API nothing", async (path) => {
    const { api, received } = apiThatRecords();
    const response = await forwardToApi(api, from(path));
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ data: null, error: { code: "NOT_FOUND", message: "Not found" } });
    expect(received).toEqual([]);
  });
});
