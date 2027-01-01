import { MembershipListSchema, MembershipSchema, TerminalCopySchema } from "@repo/contracts";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { z } from "zod";

import { openTestApp, type TestApp } from "./harness.ts";
import { type Business, newBusiness, newTill } from "./sync-harness.ts";
import { NOT_FOUND, send } from "./terminal-harness.ts";

const CopyAnswerSchema = z.object({ data: TerminalCopySchema });

const MembershipAnswerSchema = z.object({ data: MembershipSchema });
const ListAnswerSchema = z.object({ data: MembershipListSchema });
const PartyAnswerSchema = z.object({ data: z.object({ id: z.uuid() }) });

let test: TestApp;
let acme: Business;
let globex: Business;
let plain: Business;

beforeAll(async () => {
  test = await openTestApp();
  acme = await newBusiness(test, "Acme", ["pos", "golf"]);
  globex = await newBusiness(test, "Globex", ["pos", "golf"]);
  plain = await newBusiness(test, "Plain");
});

afterAll(async () => {
  await test.close();
});

const party = async (business: Business, name: string, kind: "person" | "organisation" = "person", customer = true) => {
  const shared = { kind, name, contacts: [], addresses: [], taxIds: [], customer };
  const body =
    kind === "person"
      ? { ...shared, givenName: null, familyName: null, birthDate: null }
      : { ...shared, legalName: null, tradeName: null };
  const answer = await business.manager.call("POST", "/parties", body);
  expect(answer).toMatchObject({ status: 201 });
  return PartyAnswerSchema.parse(answer.body).data.id;
};

const join = (business: Business, partyId: string, number: string) =>
  business.manager.call("POST", "/golf/memberships", { partyId, number });

const member = async (business: Business, partyId: string, number: string) => {
  const answer = await join(business, partyId, number);
  expect(answer).toMatchObject({ status: 201 });
  return MembershipAnswerSchema.parse(answer.body).data;
};

const end = (business: Business, id: string) => business.manager.call("POST", `/golf/memberships/${id}/end`);

const list = async (business: Business) =>
  ListAnswerSchema.parse((await business.manager.call("GET", "/golf/memberships")).body).data;

const refusal = (code: string, message?: string) => ({
  status: 409,
  body: { error: message === undefined ? { code } : { code, message } },
});

describe("golf memberships", () => {
  it("puts only the active ones in the terminal copy, each as a party and a number", async () => {
    const initech = await newBusiness(test, "Initech", ["pos", "golf"]);
    const kim = await party(initech, "Kim Go");
    const lou = await party(initech, "Lou Uy");
    await member(initech, kim, "K-1");
    await end(initech, (await member(initech, lou, "L-1")).id);
    const till = await newTill(test, initech);
    const answer = await send(test, "GET", "/terminal/copy", undefined, till.headers);
    const copy = CopyAnswerSchema.parse(answer.body).data;
    expect(copy.golf?.members).toStrictEqual([{ partyId: kim, number: "K-1" }]);
  });

  it("adds one with its number trimmed, ends it, and audits both", async () => {
    const ana = await party(acme, "Ana Cruz");
    const added = await member(acme, ana, "  M-1042 ");
    expect(added).toMatchObject({ partyId: ana, name: "Ana Cruz", number: "M-1042", status: "active" });
    expect(await end(acme, added.id)).toMatchObject({ status: 200, body: { data: { status: "ended" } } });
    expect(await end(acme, added.id)).toMatchObject({ status: 200 });
    expect(await list(acme)).toContainEqual({ ...added, status: "ended" });
    const audited = await test.query(sql`select action, after->>'status' as status from audit_log
      where table_name = 'golf_memberships' and after->>'id' = ${added.id} order by id`);
    expect(audited).toMatchObject([
      { action: "insert", status: "active" },
      { action: "update", status: "ended" },
    ]);
  });

  it("never gives a number twice, whatever its case, and says who holds it", async () => {
    const ben = await party(acme, "Ben Reyes");
    const held = await member(acme, ben, "F-7");
    const cai = await party(acme, "Cai Santos");
    const taken = refusal("MEMBER_NUMBER_TAKEN", "F-7 belongs to Ben Reyes");
    expect(await join(acme, cai, "f-7")).toMatchObject(taken);
    await end(acme, held.id);
    expect(await join(acme, cai, "F-7")).toMatchObject(taken);
  });

  it("allows one active membership each, and a new number after it ends", async () => {
    const dee = await party(acme, "Dee Lim");
    const first = await member(acme, dee, "D-1");
    expect(await join(acme, dee, "D-2")).toMatchObject(refusal("MEMBERSHIP_ACTIVE"));
    await end(acme, first.id);
    expect(await member(acme, dee, "D-2")).toMatchObject({ status: "active" });
  });

  it("takes only a customer who is a person", async () => {
    const organisation = await party(acme, "Acme Holdings", "organisation");
    const staff = await party(acme, "Not A Customer", "person", false);
    for (const holder of [organisation, staff]) {
      expect(await join(acme, holder, "X-1")).toMatchObject(refusal("MEMBER_NOT_PERSON_CUSTOMER"));
    }
  });

  it("is never another tenant's", async () => {
    const ana = await party(acme, "Only Ours");
    const ours = await member(acme, ana, "O-1");
    expect(await join(globex, ana, "O-2")).toEqual(NOT_FOUND);
    expect(await end(globex, ours.id)).toEqual(NOT_FOUND);
    expect(await list(globex)).toEqual([]);
  });

  it("needs membership.manage, and golf on", async () => {
    const umbrella = await newBusiness(test, "Umbrella", ["pos", "golf"]);
    await test.query(sql`
      update access_roles set permissions = array_remove(permissions, 'membership.manage')
      where tenant_id = ${umbrella.tenant.tenantId}`);
    const ana = await party(umbrella, "Ana Cruz");
    const forbidden = { status: 403, body: { error: { code: "FORBIDDEN" } } };
    expect(await join(umbrella, ana, "U-1")).toMatchObject(forbidden);
    expect(await umbrella.manager.call("GET", "/golf/memberships")).toMatchObject(forbidden);
    const off = { status: 403, body: { error: { code: "MODULE_OFF" } } };
    expect(await plain.manager.call("GET", "/golf/memberships")).toMatchObject(off);
  });
});
