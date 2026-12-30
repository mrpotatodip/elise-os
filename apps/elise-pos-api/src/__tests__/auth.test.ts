import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { openTestApp, PASSWORD, type TestApp } from "./harness.ts";

let test: TestApp;

const post = async (path: string, body: Record<string, string>) => {
  const res = await test.app.request(path, {
    method: "POST",
    headers: { "content-type": "application/json", origin: "http://localhost" },
    body: JSON.stringify(body),
  });
  return { status: res.status, body: await res.json() };
};

beforeAll(async () => {
  test = await openTestApp();
  await test.addTenant("Acme", "acme@example.com");
});

afterAll(async () => {
  await test.close();
});

describe("sign-in", () => {
  it("answers a wrong password in the envelope", async () => {
    const answer = await post("/auth/sign-in/email", { email: "acme@example.com", password: "not the password" });
    expect(answer).toEqual({
      status: 401,
      body: { data: null, error: { code: "INVALID_EMAIL_OR_PASSWORD", message: "Invalid email or password" } },
    });
  });

  it("offers no sign-up", async () => {
    const answer = await post("/auth/sign-up/email", { email: "new@example.com", password: PASSWORD, name: "New" });
    expect(answer).toMatchObject({ status: 404, body: { data: null, error: { code: "NOT_FOUND" } } });
  });

  it("answers in the envelope and sets the session cookie", async () => {
    const res = await test.app.request("/auth/sign-in/email", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: "acme@example.com", password: PASSWORD }),
    });
    expect(await res.json()).toEqual({ data: { ok: true }, error: null });
    expect(res.headers.get("set-cookie")).toMatch(/HttpOnly/u);
  });
});

describe("sign-out", () => {
  it("ends the session", async () => {
    const session = await test.signIn("acme@example.com");
    expect((await session.call("POST", "/auth/sign-out")).body).toEqual({ data: { ok: true }, error: null });
    expect((await session.call("GET", "/me")).status).toBe(401);
  });

  it.each([
    ["the web app's origin", "http://web.localhost", 200],
    ["another origin", "http://elsewhere.localhost", 403],
  ])("checks the session cookie sent from %s", async (_, origin, status) => {
    const session = await test.signIn("acme@example.com");
    const answer = await session.call("POST", "/auth/sign-out", undefined, { origin });
    expect(answer.status).toBe(status);
  });
});
