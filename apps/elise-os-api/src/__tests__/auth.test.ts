import { resetPassword } from "@repo/db";
import { hashPassword } from "better-auth/crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { NOW, openTestApp, PASSWORD, type TestApp } from "./harness.ts";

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

describe("the sign-in limit", { timeout: 30_000 }, () => {
  const TOO_MANY = {
    status: 429,
    body: {
      data: null,
      error: { code: "TOO_MANY_TRIES", message: "Too many sign-in tries. Try again in 15 minutes." },
    },
  };
  const trySignIn = (email: string, password: string) => post("/auth/sign-in/email", { email, password });
  const failFiveTimes = async (email: string) => {
    for (let tries = 0; tries < 5; tries += 1) {
      expect((await trySignIn(email, "not the password")).status).toBe(401);
    }
  };

  it("refuses the sixth try for an email, even with the right password", async () => {
    await test.addTenant("Locked", "locked@example.com");
    await failFiveTimes("locked@example.com");
    expect(await trySignIn("Locked@Example.com", PASSWORD)).toEqual(TOO_MANY);
  });

  it("limits an email with no login the same way", async () => {
    await failFiveTimes("nobody@example.com");
    expect(await trySignIn("nobody@example.com", PASSWORD)).toEqual(TOO_MANY);
  });

  it("starts the count again after a sign-in that works", async () => {
    await test.addTenant("Forgetful", "forgetful@example.com");
    for (let tries = 0; tries < 4; tries += 1) await trySignIn("forgetful@example.com", "not the password");
    expect((await trySignIn("forgetful@example.com", PASSWORD)).status).toBe(200);
    await failFiveTimes("forgetful@example.com");
  });

  it("allows tries again 15 minutes after the first", async () => {
    await test.addTenant("Patient", "patient@example.com");
    await failFiveTimes("patient@example.com");
    Object.assign(test.deps, { now: () => NOW + 15 * 60 * 1000 - 1 });
    expect(await trySignIn("patient@example.com", PASSWORD)).toEqual(TOO_MANY);
    Object.assign(test.deps, { now: () => NOW + 15 * 60 * 1000 });
    expect((await trySignIn("patient@example.com", PASSWORD)).status).toBe(200);
    Object.assign(test.deps, { now: () => NOW });
  });
});

describe("a password reset", { timeout: 30_000 }, () => {
  const NEW_PASSWORD = "a brand new password";
  const reset = async (email: string) => resetPassword(test.db, email, await hashPassword(NEW_PASSWORD));
  const signInWith = async (email: string, password: string) =>
    (await post("/auth/sign-in/email", { email, password })).status;

  it("sets the new password and ends that login's sessions, and no other's", async () => {
    await test.addTenant("Reset", "reset@example.com");
    const theirs = await test.signIn("reset@example.com");
    const other = await test.signIn("acme@example.com");
    expect(await reset("Reset@Example.com")).toBe(true);
    expect((await theirs.call("GET", "/me")).status).toBe(401);
    expect((await other.call("GET", "/me")).status).toBe(200);
    expect(await signInWith("reset@example.com", PASSWORD)).toBe(401);
    expect(await signInWith("reset@example.com", NEW_PASSWORD)).toBe(200);
  });

  it("lets a login that hit the sign-in limit back in", async () => {
    await test.addTenant("Stuck", "stuck@example.com");
    for (let tries = 0; tries < 6; tries += 1) await signInWith("stuck@example.com", "not the password");
    await reset("stuck@example.com");
    expect(await signInWith("stuck@example.com", NEW_PASSWORD)).toBe(200);
  });

  it("changes nothing for an email with no login", async () => {
    expect(await reset("missing@example.com")).toBe(false);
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
