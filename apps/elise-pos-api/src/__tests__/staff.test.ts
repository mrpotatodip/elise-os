import { pbkdf2Sync } from "node:crypto";

import { StaffSchema } from "@repo/contracts";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { z } from "zod";

import { openTestApp, type TestApp } from "./harness.ts";

type Tenant = Awaited<ReturnType<TestApp["addTenant"]>>;

const StaffAnswerSchema = z.object({ data: StaffSchema });

let test: TestApp;
let acme: Tenant;
let other: Tenant;
let manager: Awaited<ReturnType<typeof signedIn>>;

const NOT_FOUND = { status: 404, body: { data: null, error: { code: "NOT_FOUND", message: "Not found" } } };

const signedIn = async (tenant: Tenant, email: string) => {
  const session = await test.signIn(email);
  await session.call("PUT", "/me/tenant", { tenantId: tenant.tenantId });
  return session;
};

const tillStaff = (tenant: Tenant, name: string) => ({
  name,
  roleId: tenant.roleId,
  storeIds: [tenant.storeId],
  pin: "4821",
});

const addParty = async (tenant: Tenant, kind: "person" | "organisation", name: string) => {
  const partyId = test.deps.newId<"Staff">();
  await test.query(sql`
    insert into parties (tenant_id, id, kind, display_name)
    values (${tenant.tenantId}, ${partyId}, ${kind}, ${name})`);
  if (kind === "person") {
    await test.query(sql`insert into party_persons (tenant_id, party_id) values (${tenant.tenantId}, ${partyId})`);
  }
  return partyId;
};

const staffRow = async (staffId: string) => {
  const [row] = await test.query(sql`
    select p.kind, p.display_name, pp.login_id, s.role_id, s.store_ids, s.status, s.ended_at,
      s.pin_verifier, s.offline_pin_verifier
    from party_staff s
    join party_persons pp on pp.tenant_id = s.tenant_id and pp.party_id = s.party_id
    join parties p on p.tenant_id = s.tenant_id and p.id = s.party_id
    where s.party_id = ${staffId}`);
  return row;
};

const opensWith = (verifier: string, pin: string) => {
  const [scheme, iterations, salt = "", hash] = verifier.split("$");
  const derived = pbkdf2Sync(pin, Buffer.from(salt, "base64"), Number(iterations), 32, "sha256");
  return scheme === "pbkdf2-sha256" && derived.toString("base64") === hash;
};

beforeAll(async () => {
  test = await openTestApp();
  acme = await test.addTenant("Acme", "acme@example.com");
  other = await test.addTenant("Other", "other@example.com");
  manager = await signedIn(acme, "acme@example.com");
});

afterAll(async () => {
  await test.close();
});

describe("POST /staff", () => {
  it("makes a till-only staff member with no login, and keeps the PIN only as a verifier", async () => {
    const answer = await manager.call("POST", "/staff", tillStaff(acme, "Ben Cruz"));
    expect(answer).toMatchObject({
      status: 201,
      body: {
        data: { name: "Ben Cruz", roleId: acme.roleId, storeIds: [acme.storeId], status: "active", endedAt: null },
        error: null,
      },
    });
    const row = await staffRow(StaffAnswerSchema.parse(answer.body).data.id);
    expect(row).toMatchObject({ kind: "person", display_name: "Ben Cruz", login_id: null });
    const verifier = String(row?.["pin_verifier"]);
    expect(verifier).not.toContain("4821");
    expect([opensWith(verifier, "4821"), opensWith(verifier, "4822")]).toEqual([true, false]);
  });

  it("gives a staff role to a person party already there, and only one", async () => {
    const partyId = await addParty(acme, "person", "Regular Customer");
    const body = { partyId, roleId: acme.roleId, storeIds: null, pin: "4821" };
    expect(await manager.call("POST", "/staff", body)).toMatchObject({
      status: 201,
      body: { data: { id: partyId, name: "Regular Customer", storeIds: null } },
    });
    expect(await manager.call("POST", "/staff", body)).toMatchObject({
      status: 409,
      body: { data: null, error: { code: "ALREADY_STAFF" } },
    });
  });

  it("refuses an organisation party, which cannot hold a staff role", async () => {
    const partyId = await addParty(acme, "organisation", "Harbour Supplies");
    const body = { partyId, roleId: acme.roleId, storeIds: null, pin: "4821" };
    expect(await manager.call("POST", "/staff", body)).toMatchObject({
      status: 422,
      body: { data: null, error: { code: "NOT_A_PERSON" } },
    });
  });

  it("takes a party ID or a new name, never both or neither", async () => {
    const partyId = await addParty(acme, "person", "Both");
    const neither = { roleId: acme.roleId, storeIds: null, pin: "4821" };
    const answers = await Promise.all([
      manager.call("POST", "/staff", neither),
      manager.call("POST", "/staff", { ...neither, partyId, name: "Both" }),
    ]);
    expect(answers.map((answer) => answer.status)).toEqual([400, 400]);
  });

  it("leaves no PIN verifier in the audit log", async () => {
    const staffId = await addStaff("Audited");
    const verifier = String((await staffRow(staffId))?.["pin_verifier"]);
    const audited = await test.query(sql`
      select after ->> 'role_id' as role_id, position(${verifier} in after::text) as leaked
      from audit_log where table_name = 'party_staff' and after ->> 'party_id' = ${staffId}`);
    expect(audited).toEqual([{ role_id: acme.roleId, leaked: 0 }]);
  });

  it.each(["123", "1234567", "12a4", ""])("refuses the staff PIN %o, which is not 4 to 6 digits", async (pin) => {
    const answer = await manager.call("POST", "/staff", { ...tillStaff(acme, "Nobody"), pin });
    expect(answer).toMatchObject({ status: 400, body: { data: null, error: { code: "VALIDATION_ERROR" } } });
  });

  it.each(["1234", "123456"])("takes the staff PIN %s", async (pin) => {
    const answer = await manager.call("POST", "/staff", { ...tillStaff(acme, `PIN of ${pin.length}`), pin });
    expect(answer.status).toBe(201);
  });
});

const addStore = async (tenant: Tenant) => {
  const storeId = test.deps.newId<"Store">();
  await test.query(sql`
    insert into tenant_stores (tenant_id, id, name, timezone)
    values (${tenant.tenantId}, ${storeId}, 'Annex', 'Asia/Manila')`);
  return storeId;
};

const scopedManager = async (email: string) => {
  const tenant = await test.addTenant(email, email);
  const annex = await addStore(tenant);
  await test.query(sql`update party_staff set store_ids = array[${annex}::uuid] where tenant_id = ${tenant.tenantId}`);
  return { tenant, annex, session: await signedIn(tenant, email) };
};

const staffCount = async (tenant: Tenant) => {
  const [row] = await test.query(sql`
    select (select count(*) from party_staff where tenant_id = ${tenant.tenantId})::int as staff,
      (select count(*) from parties where tenant_id = ${tenant.tenantId})::int as parties`);
  return row;
};

describe("POST /staff for another tenant's IDs", () => {
  it("answers not found for its party, role or store, and writes nothing", async () => {
    const theirParty = await addParty(other, "person", "Theirs");
    const before = await Promise.all([staffCount(acme), staffCount(other)]);
    const mine = { roleId: acme.roleId, storeIds: [acme.storeId], pin: "4821" };
    expect(await manager.call("POST", "/staff", { ...mine, partyId: theirParty })).toEqual(NOT_FOUND);
    expect(await manager.call("POST", "/staff", { ...mine, name: "A", roleId: other.roleId })).toEqual(NOT_FOUND);
    expect(await manager.call("POST", "/staff", { ...mine, name: "B", storeIds: [other.storeId] })).toEqual(NOT_FOUND);
    expect(await Promise.all([staffCount(acme), staffCount(other)])).toEqual(before);
  });
});

describe("a manager with a store list", () => {
  it("gives only stores on that list", async () => {
    const { tenant, annex, session } = await scopedManager("narrow@example.com");
    const body = { name: "Ben", roleId: tenant.roleId, pin: "4821" };
    expect(await session.call("POST", "/staff", { ...body, storeIds: [tenant.storeId] })).toEqual(NOT_FOUND);
    expect(await session.call("POST", "/staff", { ...body, storeIds: null })).toEqual(NOT_FOUND);
    expect((await session.call("POST", "/staff", { ...body, storeIds: [annex] })).status).toBe(201);
  });
});

describe("a staff member without the staff permission", () => {
  it("reaches no staff route", async () => {
    const tenant = await test.addTenant("Clerks", "clerk@example.com");
    await test.query(sql`update access_roles set permissions = '{}' where tenant_id = ${tenant.tenantId}`);
    const clerk = await signedIn(tenant, "clerk@example.com");
    const routes = [["POST", "/staff", tillStaff(tenant, "Friend")], ...onStaff(tenant.managerId)] as const;
    const refused = {
      status: 403,
      body: { data: null, error: { code: "FORBIDDEN", message: "Your permission role does not allow this" } },
    };
    const answers = await Promise.all(routes.map(([method, path, body]) => clerk.call(method, path, body)));
    expect(answers).toEqual([refused, refused, refused, refused]);
  });
});

const RoleAnswerSchema = z.object({ data: z.object({ id: z.uuid() }) });

const FORBIDDEN_GRANT = { status: 403, body: { data: null, error: { code: "PERMISSION_NOT_HELD" } } };

// -----
// A tenant whose signed-in staff member holds `staff.manage` only, next to a
// manager who holds everything.
// -----
const supervised = async (email: string) => {
  const tenant = await test.addTenant(email, email);
  const session = await signedIn(tenant, email);
  const addRole = async (name: string, permissions: string[]) =>
    RoleAnswerSchema.parse((await session.call("POST", "/permission-roles", { name, permissions })).body).data.id;
  const all = await addRole("Everything", ["staff.manage", "price.manage"]);
  const boss = await session.call("POST", "/staff", { name: "Boss", roleId: all, storeIds: null, pin: "4821" });
  const lead = await addRole("Lead", ["staff.manage"]);
  await test.query(sql`update party_staff set role_id = ${lead}
    where tenant_id = ${tenant.tenantId} and party_id = ${tenant.managerId}`);
  return { session, all, lead, bossId: StaffAnswerSchema.parse(boss.body).data.id };
};

describe("permission roles", () => {
  it("are made and listed by name", async () => {
    const tenant = await test.addTenant("Roles", "roles@example.com");
    const session = await signedIn(tenant, "roles@example.com");
    const body = { name: "Cashier", permissions: ["price.open"] };
    const made = await session.call("POST", "/permission-roles", body);
    expect(made).toMatchObject({ status: 201, body: { data: body, error: null } });
    expect(await session.call("GET", "/permission-roles")).toMatchObject({
      status: 200,
      body: { data: [{ name: "Cashier", permissions: ["price.open"] }, { name: "Manager" }] },
    });
    expect(await session.call("POST", "/permission-roles", body)).toMatchObject({
      status: 409,
      body: { error: { code: "ROLE_NAME_TAKEN" } },
    });
  });

  it("are not listed to another tenant", async () => {
    await manager.call("POST", "/permission-roles", { name: "Only Acme", permissions: [] });
    const session = await signedIn(other, "other@example.com");
    const listed = await session.call("GET", "/permission-roles");
    expect(JSON.stringify(listed.body)).not.toContain("Only Acme");
  });

  it.each([["price.manage"], ["made.up"]])("cannot hold %s when their maker does not", async (permission) => {
    const { session } = await supervised(`maker-${permission}@example.com`);
    const body = { name: "Bigger", permissions: [permission] };
    expect(await session.call("POST", "/permission-roles", body)).toMatchObject(FORBIDDEN_GRANT);
  });
});

describe("a manager who holds less than a staff member", () => {
  it("cannot give anyone that staff member's permission role", async () => {
    const { session, all } = await supervised("grant@example.com");
    const body = { name: "Friend", roleId: all, storeIds: null, pin: "4821" };
    expect(await session.call("POST", "/staff", body)).toMatchObject(FORBIDDEN_GRANT);
  });

  it("cannot set their PIN or invite them", async () => {
    const { session, bossId } = await supervised("takeover@example.com");
    const before = await staffRow(bossId);
    expect(await session.call("PUT", `/staff/${bossId}/pin`, { pin: "1111" })).toMatchObject(FORBIDDEN_GRANT);
    const invite = { email: "me@example.com" };
    expect(await session.call("POST", `/staff/${bossId}/invites`, invite)).toMatchObject(FORBIDDEN_GRANT);
    expect(await staffRow(bossId)).toEqual(before);
    expect(await invitesFor(bossId)).toEqual([]);
  });
});

const addStaff = async (name: string) => {
  const answer = await manager.call("POST", "/staff", tillStaff(acme, name));
  return StaffAnswerSchema.parse(answer.body).data.id;
};

describe("PUT /staff/:staffId/pin", () => {
  it("replaces the PIN, and keeps no verifier in the audit log", async () => {
    const staffId = await addStaff("Resets");
    const old = String((await staffRow(staffId))?.["pin_verifier"]);
    expect(await manager.call("PUT", `/staff/${staffId}/pin`, { pin: "905317" })).toEqual({
      status: 200,
      body: { data: { ok: true }, error: null },
    });
    const verifier = String((await staffRow(staffId))?.["pin_verifier"]);
    expect([opensWith(verifier, "905317"), opensWith(verifier, "4821")]).toEqual([true, false]);
    const leaks = await test.query(sql`
      select id from audit_log
      where position(${old} in coalesce(before::text, '') || coalesce(after::text, '')) > 0
        or position(${verifier} in coalesce(before::text, '') || coalesce(after::text, '')) > 0`);
    expect(leaks).toEqual([]);
  });

  it("refuses a PIN that is not 4 to 6 digits, and keeps the old one", async () => {
    const staffId = await addStaff("Keeps");
    const answer = await manager.call("PUT", `/staff/${staffId}/pin`, { pin: "12" });
    expect(answer).toMatchObject({ status: 400, body: { error: { code: "VALIDATION_ERROR" } } });
    expect(opensWith(String((await staffRow(staffId))?.["pin_verifier"]), "4821")).toBe(true);
  });
});

describe("PATCH /staff/:staffId", () => {
  it("ends the role with an end time, revokes both PINs, and keeps the party", async () => {
    const staffId = await addStaff("Leaver");
    await test.query(sql`update party_staff set offline_pin_verifier = 'approver' where party_id = ${staffId}`);
    const answer = await manager.call("PATCH", `/staff/${staffId}`, {
      status: "ended",
      endedAt: "2027-01-31T10:00:00.000Z",
    });
    expect(answer).toMatchObject({
      status: 200,
      body: { data: { id: staffId, name: "Leaver", status: "ended", endedAt: "2027-01-31T10:00:00.000Z" } },
    });
    expect(await staffRow(staffId)).toMatchObject({
      display_name: "Leaver",
      status: "ended",
      pin_verifier: null,
      offline_pin_verifier: null,
    });
  });

  it("ends the role now when no end time is given", async () => {
    const staffId = await addStaff("Today");
    expect(await manager.call("PATCH", `/staff/${staffId}`, { status: "ended" })).toMatchObject({
      body: { data: { endedAt: "2027-01-15T02:00:00.000Z" } },
    });
  });

  it("leaves an ended role ended: no new PIN, no second end time", async () => {
    const staffId = await addStaff("Gone");
    await manager.call("PATCH", `/staff/${staffId}`, { status: "ended" });
    const refused = { status: 409, body: { data: null, error: { code: "STAFF_ENDED" } } };
    expect(await manager.call("PUT", `/staff/${staffId}/pin`, { pin: "1234" })).toMatchObject(refused);
    const later = { status: "ended", endedAt: "2027-02-01T00:00:00.000Z" };
    expect(await manager.call("PATCH", `/staff/${staffId}`, later)).toMatchObject(refused);
    expect(await staffRow(staffId)).toMatchObject({ pin_verifier: null });
  });
});

const onStaff = (staffId: string) =>
  [
    ["PUT", `/staff/${staffId}/pin`, { pin: "1234" }],
    ["PATCH", `/staff/${staffId}`, { status: "ended" }],
    ["POST", `/staff/${staffId}/invites`, { email: "taken-over@example.com" }],
  ] as const;

const invitesFor = async (staffId: string) => test.query(sql`select id from party_invites where party_id = ${staffId}`);

describe("a staff route on a staff member out of the manager's reach", () => {
  it("answers not found for another tenant's staff, and changes nothing", async () => {
    const before = await staffRow(other.managerId);
    const answers = await Promise.all(
      onStaff(other.managerId).map(([method, path, body]) => manager.call(method, path, body)),
    );
    expect(answers).toEqual([NOT_FOUND, NOT_FOUND, NOT_FOUND]);
    expect(await staffRow(other.managerId)).toEqual(before);
    expect(await invitesFor(other.managerId)).toEqual([]);
  });

  it("answers not found to a manager whose stores do not cover theirs", async () => {
    const { tenant, session } = await scopedManager("covered@example.com");
    const everywhere = await addParty(tenant, "person", "Every store");
    await test.query(sql`
      insert into party_staff (tenant_id, party_id, role_id)
      values (${tenant.tenantId}, ${everywhere}, ${tenant.roleId})`);
    const answers = await Promise.all(
      onStaff(everywhere).map(([method, path, body]) => session.call(method, path, body)),
    );
    expect(answers).toEqual([NOT_FOUND, NOT_FOUND, NOT_FOUND]);
  });
});
