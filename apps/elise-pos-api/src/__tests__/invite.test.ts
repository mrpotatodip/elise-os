import { CreatedInviteSchema, MeSchema, StaffSchema } from "@repo/contracts";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { z } from "zod";

import { openTestApp, PASSWORD, type TestApp } from "./harness.ts";

type Tenant = Awaited<ReturnType<TestApp["addTenant"]>>;

const StaffAnswerSchema = z.object({ data: StaffSchema });
const InviteAnswerSchema = z.object({ data: CreatedInviteSchema });
const MeAnswerSchema = z.object({ data: MeSchema });

let test: TestApp;
let acme: Tenant;
let manager: Awaited<ReturnType<typeof signedIn>>;

const signedIn = async (tenant: Tenant, email: string) => {
  const session = await test.signIn(email);
  await session.call("PUT", "/me/tenant", { tenantId: tenant.tenantId });
  return session;
};

const addStaff = async (name: string) => {
  const body = { name, roleId: acme.roleId, storeIds: [acme.storeId], pin: "4821" };
  return StaffAnswerSchema.parse((await manager.call("POST", "/staff", body)).body).data.id;
};

const invite = async (staffId: string, to: Record<string, string>) =>
  InviteAnswerSchema.parse((await manager.call("POST", `/staff/${staffId}/invites`, to)).body).data.token;

const accept = async (body: Record<string, string>) => {
  const res = await test.app.request("/invites/acceptance", {
    method: "POST",
    headers: { "content-type": "application/json", origin: "http://localhost" },
    body: JSON.stringify(body),
  });
  return { status: res.status, body: await res.json() };
};

const tenantsOf = async (email: string) => {
  const session = await test.signIn(email);
  return MeAnswerSchema.parse((await session.call("GET", "/me")).body).data.tenants;
};

const loginIdOf = async (staffId: string) => {
  const [row] = await test.query(sql`select login_id from party_persons where party_id = ${staffId}`);
  return row?.["login_id"];
};

const ACCEPTED = { status: 201, body: { data: { ok: true }, error: null } };

beforeAll(async () => {
  test = await openTestApp();
  acme = await test.addTenant("Acme", "acme@example.com");
  manager = await signedIn(acme, "acme@example.com");
});

afterAll(async () => {
  await test.close();
});

describe("an invite by email", () => {
  it("accepted with a new login, links that login to the person party", async () => {
    const staffId = await addStaff("Nina");
    const answer = await manager.call("POST", `/staff/${staffId}/invites`, { email: "nina@example.com" });
    expect(answer).toMatchObject({ status: 201, body: { data: { expiresAt: "2027-01-22T02:00:00.000Z" } } });
    const { token } = InviteAnswerSchema.parse(answer.body).data;
    expect(await accept({ token, password: PASSWORD })).toEqual(ACCEPTED);
    expect(await tenantsOf("nina@example.com")).toEqual([{ id: acme.tenantId, name: "Acme" }]);
    expect(await loginIdOf(staffId)).not.toBeNull();
  });

  it("keeps only a hash of its token", async () => {
    const staffId = await addStaff("Hashed");
    const token = await invite(staffId, { email: "hashed@example.com" });
    const [row] = await test.query(
      sql`select to_jsonb(i)::text as row from party_invites i where party_id = ${staffId}`,
    );
    expect(token.length).toBeGreaterThanOrEqual(32);
    expect(String(row?.["row"])).not.toContain(token);
  });
});

const NOT_FOUND = { status: 404, body: { data: null, error: { code: "NOT_FOUND", message: "Not found" } } };

const gone = (code: string, message: string) => ({ status: 410, body: { data: null, error: { code, message } } });
const USED = gone("INVITE_USED", "This invite link has already been used");
const EXPIRED = gone("INVITE_EXPIRED", "This invite link has expired or was replaced");

describe("an invite token", () => {
  it("works once", async () => {
    const staffId = await addStaff("Once");
    const token = await invite(staffId, { phone: "+639170000001" });
    expect(await accept({ token, password: PASSWORD, email: "once@example.com" })).toEqual(ACCEPTED);
    expect(await accept({ token, password: PASSWORD, email: "twice@example.com" })).toEqual(USED);
    expect((await test.signIn("twice@example.com")).status).toBe(401);
  });

  it("no longer works after its seven days", async () => {
    const staffId = await addStaff("Late");
    const token = await invite(staffId, { email: "late@example.com" });
    await test.query(sql`update party_invites set expires_at = '2027-01-15T02:00:00Z' where party_id = ${staffId}`);
    expect(await accept({ token, password: PASSWORD })).toEqual(EXPIRED);
  });

  it("is replaced by a newer invite to the same person", async () => {
    const staffId = await addStaff("Retyped");
    const first = await invite(staffId, { email: "tpyo@example.com" });
    const second = await invite(staffId, { email: "typo@example.com" });
    expect(await accept({ token: first, password: PASSWORD })).toEqual(EXPIRED);
    expect(await accept({ token: second, password: PASSWORD })).toEqual(ACCEPTED);
  });

  it("no longer works once the staff role has ended", async () => {
    const staffId = await addStaff("Left");
    const token = await invite(staffId, { email: "left@example.com" });
    await manager.call("PATCH", `/staff/${staffId}`, { status: "ended" });
    expect(await accept({ token, password: PASSWORD })).toEqual(NOT_FOUND);
    expect(await loginIdOf(staffId)).toBeNull();
  });

  it("is never made for an ended staff role", async () => {
    const staffId = await addStaff("Former");
    await manager.call("PATCH", `/staff/${staffId}`, { status: "ended" });
    expect(await manager.call("POST", `/staff/${staffId}/invites`, { email: "former@example.com" })).toMatchObject({
      status: 409,
      body: { error: { code: "STAFF_ENDED" } },
    });
  });
});

describe("an invite accepted with an existing login", () => {
  it("links that login to the person party, which then reaches both tenants", async () => {
    const other = await test.addTenant("Harbour", "two@example.com");
    const session = await test.signIn("two@example.com");
    const staffId = await addStaff("Second job");
    const token = await invite(staffId, { email: "work@example.com" });
    expect(await session.call("POST", "/invites/acceptance", { token })).toEqual(ACCEPTED);
    expect(await loginIdOf(staffId)).toBe(other.loginId);
    expect(await tenantsOf("two@example.com")).toEqual([
      { id: acme.tenantId, name: "Acme" },
      { id: other.tenantId, name: "Harbour" },
    ]);
  });

  it("needs that login to be signed in, and leaves the invite usable", async () => {
    const staffId = await addStaff("Anonymous");
    const token = await invite(staffId, { email: "anon@example.com" });
    expect(await accept({ token })).toMatchObject({ status: 401, body: { error: { code: "UNAUTHORIZED" } } });
    expect(await accept({ token, password: PASSWORD })).toEqual(ACCEPTED);
  });

  it("is refused for a login that is already another staff member here", async () => {
    const staffId = await addStaff("Duplicate");
    const token = await invite(staffId, { email: "dup@example.com" });
    expect(await manager.call("POST", "/invites/acceptance", { token })).toMatchObject({
      status: 409,
      body: { data: null, error: { code: "LOGIN_IN_USE" } },
    });
    expect(await loginIdOf(staffId)).toBeNull();
    expect(await accept({ token, password: PASSWORD })).toEqual(ACCEPTED);
  });
});

describe("a new login for an invite", () => {
  it("is refused for an email that already has a login, whose password stays", async () => {
    const staffId = await addStaff("Impostor");
    const token = await invite(staffId, { email: "acme@example.com" });
    expect(await accept({ token, password: "another password" })).toMatchObject({
      status: 409,
      body: { data: null, error: { code: "LOGIN_EXISTS" } },
    });
    expect((await test.signIn("acme@example.com")).status).toBe(200);
    expect(await loginIdOf(staffId)).toBeNull();
  });

  it("needs an email when the invite went to a phone", async () => {
    const staffId = await addStaff("Phone only");
    const token = await invite(staffId, { phone: "+639170000002" });
    expect(await accept({ token, password: PASSWORD })).toMatchObject({
      status: 400,
      body: { data: null, error: { code: "EMAIL_REQUIRED" } },
    });
    expect(await accept({ token, password: PASSWORD, email: "phone@example.com" })).toEqual(ACCEPTED);
  });
});

describe("a staff member who has a login", () => {
  it("gets no second invite", async () => {
    const staffId = await addStaff("Linked");
    await accept({ token: await invite(staffId, { email: "linked@example.com" }), password: PASSWORD });
    expect(await manager.call("POST", `/staff/${staffId}/invites`, { email: "again@example.com" })).toMatchObject({
      status: 409,
      body: { data: null, error: { code: "ALREADY_LINKED" } },
    });
  });

  it("reaches no tenant route after the end time, and keeps the login link", async () => {
    const staffId = await addStaff("Ended");
    await accept({ token: await invite(staffId, { email: "ended@example.com" }), password: PASSWORD });
    const session = await test.signIn("ended@example.com");
    await session.call("PUT", "/me/tenant", { tenantId: acme.tenantId });
    expect((await session.call("GET", "/stores")).status).toBe(200);
    await manager.call("PATCH", `/staff/${staffId}`, { status: "ended" });
    expect(await session.call("GET", "/stores")).toMatchObject({ status: 403, body: { error: { code: "NO_TENANT" } } });
    expect(await loginIdOf(staffId)).not.toBeNull();
  });
});

describe("accepting an invite against another tenant", () => {
  it("answers not found for a token that no invite has", async () => {
    expect(await accept({ token: "no-such-token", password: PASSWORD })).toEqual(NOT_FOUND);
  });

  it("takes the tenant and person from the token, whatever the body names", async () => {
    const theirs = await test.addTenant("Theirs", "theirs@example.com");
    const staffId = await addStaff("Honest");
    const token = await invite(staffId, { email: "honest@example.com" });
    const spoofed = { token, password: PASSWORD, tenantId: theirs.tenantId, partyId: theirs.managerId };
    expect(await accept(spoofed)).toEqual(ACCEPTED);
    expect(await loginIdOf(theirs.managerId)).toBe(theirs.loginId);
    expect(await tenantsOf("honest@example.com")).toEqual([{ id: acme.tenantId, name: "Acme" }]);
  });
});
