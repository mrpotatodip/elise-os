import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { z } from "zod";

import { openTestApp, type TestApp } from "./harness.ts";

type Tenant = Awaited<ReturnType<TestApp["addTenant"]>>;
type Session = Awaited<ReturnType<TestApp["signIn"]>>;
type Body = Parameters<Session["call"]>[2];

const Created = z.object({ data: z.object({ id: z.uuid() }) });

let test: TestApp;
let session: Session;

const signedIn = async (tenant: Tenant, email: string) => {
  const signed = await test.signIn(email);
  await signed.call("PUT", "/me/tenant", { tenantId: tenant.tenantId });
  return signed;
};

const newTenant = async (name: string) => {
  const email = `${name}@example.com`;
  const tenant = await test.addTenant(name, email);
  return { tenant, session: await signedIn(tenant, email) };
};

const create = async (path: string, body: Body, by: Session = session) => {
  const answer = await by.call("POST", path, body);
  expect(answer).toMatchObject({ status: 201 });
  return Created.parse(answer.body).data.id;
};

const addGroup = (key: string, isDefault = false, by: Session = session) =>
  create("/customer-groups", { key, name: key.toUpperCase(), isDefault }, by);

const addCustomer = (kind: "person" | "organisation" = "person", by: Session = session) =>
  create("/parties", { kind, name: "Buyer", customer: true }, by);

const customerOf = async (partyId: string, by: Session = session) => {
  const answer = await by.call("GET", `/parties/${partyId}`);
  return z.object({ data: z.object({ customer: z.json() }) }).parse(answer.body).data.customer;
};

const setGroup = (partyId: string, customerGroupId: string | null, by: Session = session) =>
  by.call("PUT", `/parties/${partyId}/customer`, { customerGroupId });

const refused = (status: number, code: string) => ({ status, body: { data: null, error: { code } } });

beforeAll(async () => {
  test = await openTestApp();
  ({ session } = await newTenant("Acme"));
});

afterAll(async () => {
  await test.close();
});

describe("a customer's customer group", () => {
  it("is the tenant's default while none is set on the customer", async () => {
    const own = await newTenant("Defaults");
    const partyId = await addCustomer("person", own.session);
    expect(await customerOf(partyId, own.session)).toEqual({ groupId: null, resolvedGroupId: null });
    const guest = await addGroup("guest", true, own.session);
    expect(await customerOf(partyId, own.session)).toEqual({ groupId: null, resolvedGroupId: guest });
    const tourist = await addGroup("tourist", false, own.session);
    const made = await own.session.call("PATCH", `/customer-groups/${tourist}`, { isDefault: true });
    expect(made).toMatchObject({ status: 200, body: { data: { id: tourist, isDefault: true } } });
    expect(await customerOf(partyId, own.session)).toEqual({ groupId: null, resolvedGroupId: tourist });
    expect(await own.session.call("GET", "/customer-groups")).toMatchObject({
      body: {
        data: [
          { id: guest, isDefault: false },
          { id: tourist, isDefault: true },
        ],
      },
    });
  });

  it("is the one set on the customer, until it is cleared", async () => {
    const usual = await addGroup("usual", true);
    const member = await addGroup("member");
    const partyId = await addCustomer("organisation");
    expect(await setGroup(partyId, member)).toMatchObject({
      status: 200,
      body: { data: { customer: { groupId: member, resolvedGroupId: member } } },
    });
    await setGroup(partyId, null);
    expect(await customerOf(partyId)).toEqual({ groupId: null, resolvedGroupId: usual });
  });

  it("gives the customer role to a party that had none", async () => {
    const partyId = await create("/parties", { kind: "person", name: "Not yet" });
    expect(await customerOf(partyId)).toBeNull();
    expect((await setGroup(partyId, null)).status).toBe(200);
    expect(await customerOf(partyId)).toMatchObject({ groupId: null });
  });
});

describe("POST /customer-groups", () => {
  it("refuses a key the tenant already has", async () => {
    await addGroup("twice");
    const again = await session.call("POST", "/customer-groups", { key: "twice", name: "Twice" });
    expect(again).toMatchObject(refused(409, "CUSTOMER_GROUP_KEY_TAKEN"));
  });
});

describe("a role without customer.manage", () => {
  it("neither makes a group nor sets a customer's, and can still read", async () => {
    const own = await newTenant("Clerks");
    const groupId = await addGroup("member", false, own.session);
    const partyId = await addCustomer("person", own.session);
    await test.query(sql`update access_roles set permissions = '{}' where tenant_id = ${own.tenant.tenantId}`);
    const answers = await Promise.all([
      own.session.call("POST", "/customer-groups", { key: "x", name: "X" }),
      own.session.call("PATCH", `/customer-groups/${groupId}`, { isDefault: true }),
      setGroup(partyId, groupId, own.session),
    ]);
    const forbidden = refused(403, "FORBIDDEN");
    expect(answers).toMatchObject([forbidden, forbidden, forbidden]);
    expect((await own.session.call("GET", "/customer-groups")).status).toBe(200);
  });
});

describe("customer group routes for another tenant's IDs", () => {
  it("answer not found, and list none of theirs", async () => {
    const other = await newTenant("Other");
    const theirGroup = await addGroup("secret", false, other.session);
    const theirParty = await addCustomer("person", other.session);
    const myGroup = await addGroup("mine");
    const myParty = await addCustomer();
    const answers = await Promise.all([
      session.call("PATCH", `/customer-groups/${theirGroup}`, { isDefault: true }),
      setGroup(myParty, theirGroup),
      setGroup(theirParty, myGroup),
      setGroup(theirParty, null),
    ]);
    const notFound = refused(404, "NOT_FOUND");
    expect(answers).toMatchObject([notFound, notFound, notFound, notFound]);
    expect(await customerOf(myParty)).toMatchObject({ groupId: null });
    expect(JSON.stringify((await session.call("GET", "/customer-groups")).body)).not.toContain(theirGroup);
    expect(await customerOf(theirParty, other.session)).toEqual({ groupId: null, resolvedGroupId: null });
  });
});
