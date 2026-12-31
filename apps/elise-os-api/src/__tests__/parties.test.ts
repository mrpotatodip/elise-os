import { CreatedPartySchema, PartyListItemSchema, PartySchema } from "@repo/contracts";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { z } from "zod";

import { openTestApp, type TestApp } from "./harness.ts";

type Tenant = Awaited<ReturnType<TestApp["addTenant"]>>;
type Session = Awaited<ReturnType<TestApp["signIn"]>>;
type Body = Parameters<Session["call"]>[2];

const PartyAnswerSchema = z.object({ data: PartySchema });
const CreatedAnswerSchema = z.object({ data: CreatedPartySchema });
const IdAnswerSchema = z.object({ data: z.object({ id: z.uuid() }) });
const ListAnswerSchema = z.object({ data: z.object({ items: PartyListItemSchema.array(), total: z.number() }) });

let test: TestApp;
let acme: Tenant;
let session: Session;

const signedIn = async (tenant: Tenant, email: string) => {
  const signed = await test.signIn(email);
  await signed.call("PUT", "/me/tenant", { tenantId: tenant.tenantId });
  return signed;
};

const addParty = async (body: Body, by: Session = session) => {
  const answer = await by.call("POST", "/parties", body);
  expect(answer).toMatchObject({ status: 201 });
  return PartyAnswerSchema.parse(answer.body).data;
};

beforeAll(async () => {
  test = await openTestApp();
  acme = await test.addTenant("Acme", "acme@example.com");
  session = await signedIn(acme, "acme@example.com");
});

afterAll(async () => {
  await test.close();
});

const refused = (status: number, code: string) => ({ status, body: { data: null, error: { code } } });

describe("PATCH /parties/:partyId", () => {
  it("changes a party's names", async () => {
    const made = await addParty({ kind: "person", name: "Ben", givenName: "Ben" });
    expect(await session.call("PATCH", `/parties/${made.id}`, { name: "Ben Cruz", familyName: "Cruz" })).toMatchObject({
      status: 200,
      body: { data: { name: "Ben Cruz", person: { givenName: "Ben", familyName: "Cruz" } } },
    });
  });

  it("never changes a party's kind", async () => {
    const made = await addParty({ kind: "person", name: "Carla" });
    const answer = await session.call("PATCH", `/parties/${made.id}`, { kind: "organisation" });
    expect(answer).toMatchObject(refused(400, "VALIDATION_ERROR"));
    expect(await session.call("GET", `/parties/${made.id}`)).toMatchObject({ body: { data: { kind: "person" } } });
  });

  it("refuses the names of the other kind", async () => {
    const made = await addParty({ kind: "organisation", name: "Pier Co" });
    const answer = await session.call("PATCH", `/parties/${made.id}`, { givenName: "Pier" });
    expect(answer).toMatchObject(refused(422, "WRONG_PARTY_KIND"));
  });
});

const quickAdd = (name: string) => ({
  commandId: test.deps.newId<"Command">(),
  partyId: test.deps.newId<"Party">(),
  name,
});

const partyCount = async (tenant: Tenant) => {
  const [row] = await test.query(
    sql`select count(*)::int as parties from parties where tenant_id = ${tenant.tenantId}`,
  );
  return row?.["parties"];
};

describe("POST /customers, the quick add", () => {
  it("makes a person who is a customer from only a name, under the caller's ID", async () => {
    const body = quickAdd("Dina");
    expect(await session.call("POST", "/customers", body)).toEqual({
      status: 201,
      body: { data: { id: body.partyId, name: "Dina" }, error: null },
    });
    expect(await session.call("GET", `/parties/${body.partyId}`)).toMatchObject({
      body: {
        data: {
          kind: "person",
          name: "Dina",
          person: { givenName: null, familyName: null, birthDate: null },
          customer: { groupId: null },
        },
      },
    });
  });

  it("changes nothing when the same command is sent again", async () => {
    const body = quickAdd("Eli");
    const first = await session.call("POST", "/customers", body);
    expect(first).toMatchObject({ status: 201 });
    const count = await partyCount(acme);
    expect(await session.call("POST", "/customers", body)).toEqual(first);
    expect(await session.call("POST", "/customers", { ...body, name: "Changed" })).toEqual(first);
    expect(await partyCount(acme)).toBe(count);
  });

  it("refuses a party ID that another command already used", async () => {
    const body = quickAdd("Fe");
    await session.call("POST", "/customers", body);
    const again = { ...body, commandId: test.deps.newId<"Command">(), name: "Other" };
    expect(await session.call("POST", "/customers", again)).toMatchObject(refused(409, "PARTY_ID_TAKEN"));
    expect(await session.call("GET", `/parties/${body.partyId}`)).toMatchObject({ body: { data: { name: "Fe" } } });
  });

  it("takes a command ID another tenant used as a new command", async () => {
    const other = await test.addTenant("Quick", "quick@example.com");
    const theirs = await signedIn(other, "quick@example.com");
    const body = quickAdd("Theirs");
    await theirs.call("POST", "/customers", body);
    const mine = { ...quickAdd("Mine"), commandId: body.commandId };
    expect(await session.call("POST", "/customers", mine)).toMatchObject({
      status: 201,
      body: { data: { id: mine.partyId, name: "Mine" } },
    });
  });
});

const clerkOf = async (name: string) => {
  const email = `${name}@example.com`;
  const tenant = await test.addTenant(name, email);
  await test.query(sql`update access_roles set permissions = '{}' where tenant_id = ${tenant.tenantId}`);
  return { tenant, clerk: await signedIn(tenant, email) };
};

const ID_NUMBERS = [
  { kind: "senior", number: "SC-1001" },
  { kind: "pwd", number: "PWD-2002" },
  { kind: "tin", number: "123-456-789" },
];

describe("a party's senior, PWD and tax ID numbers", () => {
  it("are read by staff with party.view_ids", async () => {
    const made = await addParty({ kind: "person", name: "Gil", taxIds: ID_NUMBERS });
    const read = await session.call("GET", `/parties/${made.id}`);
    expect(read).toMatchObject({ body: { data: { taxIds: ID_NUMBERS } } });
  });

  it("are left out of every answer to staff without it", async () => {
    const { clerk } = await clerkOf("ids-clerk");
    const made = await clerk.call("POST", "/parties", { kind: "person", name: "Hana", taxIds: ID_NUMBERS });
    const { id } = PartyAnswerSchema.parse(made.body).data;
    const answers = [
      made,
      await clerk.call("GET", `/parties/${id}`),
      await clerk.call("PATCH", `/parties/${id}`, { name: "Hana B" }),
    ];
    expect(answers.map((answer) => answer.status)).toEqual([201, 200, 200]);
    const shown = JSON.stringify(answers);
    expect(["taxIds", "SC-1001", "PWD-2002", "123-456-789"].filter((secret) => shown.includes(secret))).toEqual([]);
  });
});

describe("a likely duplicate party", () => {
  const first = {
    kind: "person",
    name: "Ines",
    contacts: [
      { kind: "phone", value: "0917 555 0101" },
      { kind: "email", value: "ines@example.com" },
    ],
    taxIds: [{ kind: "senior", number: "SC-7007" }],
  };
  let firstId: string;

  beforeAll(async () => {
    firstId = (await addParty(first)).id;
  });

  it.each([
    ["phone", { contacts: [{ kind: "phone", value: "+63 917 555 0101" }] }, "phone"],
    ["email", { contacts: [{ kind: "email", value: "Ines@Example.com" }] }, "email"],
    ["ID number", { taxIds: [{ kind: "senior", number: "sc 7007" }] }, "taxId"],
  ])("is warned about for the same %s, and still made", async (_what, details, matched) => {
    const answer = await session.call("POST", "/parties", { kind: "person", name: `Ines ${matched}`, ...details });
    expect(answer.status).toBe(201);
    const made = CreatedAnswerSchema.parse(answer.body).data;
    expect(made.duplicates).toContainEqual({ partyId: firstId, name: "Ines", matched: [matched] });
    expect((await session.call("GET", `/parties/${made.id}`)).status).toBe(200);
  });

  it("is not warned about when nothing matches", async () => {
    const made = await session.call("POST", "/parties", {
      kind: "person",
      name: "Ines",
      contacts: [{ kind: "phone", value: "0917 555 0199" }],
      taxIds: [{ kind: "tin", number: "SC-7007" }],
    });
    expect(CreatedAnswerSchema.parse(made.body).data.duplicates).toEqual([]);
  });

  it("never names another tenant's party", async () => {
    const { clerk } = await clerkOf("duplicate-clerk");
    const answer = await clerk.call("POST", "/parties", { ...first, name: "Their Ines" });
    expect(CreatedAnswerSchema.parse(answer.body).data.duplicates).toEqual([]);
  });
});

const pageOf = async (query: string) => {
  const answer = await session.call("GET", `/parties${query}`);
  return ListAnswerSchema.parse(answer.body).data;
};

const names = async (query: string) => (await pageOf(query)).items.map((party) => party.name);

describe("looking up parties", () => {
  it("finds them by part of a name, whatever the case", async () => {
    await addParty({ kind: "person", name: "Joel Santos" });
    await addParty({ kind: "organisation", name: "Santos Trading" });
    await addParty({ kind: "person", name: "Katrina" });
    expect(await names("?q=santos")).toEqual(["Joel Santos", "Santos Trading"]);
    expect(await names("?q=%25")).toEqual([]);
  });

  it("hides an archived party, which is still read by its ID", async () => {
    const made = await addParty({ kind: "person", name: "Lito Archived" });
    await session.call("PATCH", `/parties/${made.id}`, { archived: true });
    expect(await names("?q=Lito")).toEqual([]);
    expect(await names("")).not.toContain("Lito Archived");
    expect(await session.call("GET", `/parties/${made.id}`)).toMatchObject({
      status: 200,
      body: { data: { name: "Lito Archived", archived: true } },
    });
  });

  it("has no route that deletes a party", async () => {
    const made = await addParty({ kind: "person", name: "Mara" });
    expect(await session.call("DELETE", `/parties/${made.id}`)).toMatchObject(refused(404, "NOT_FOUND"));
    expect(await names("?q=Mara")).toEqual(["Mara"]);
  });

  it("lists only the customers when asked for them", async () => {
    await addParty({ kind: "person", name: "Filter Buyer", customer: true });
    await addParty({ kind: "person", name: "Filter Other" });
    expect(await names("?q=Filter&role=customer")).toEqual(["Filter Buyer"]);
  });

  it("pages the list 50 at a time, and counts every match", async () => {
    for (let number = 1; number <= 51; number += 1) {
      await addParty({ kind: "person", name: `Paged ${String(number).padStart(2, "0")}`, customer: true });
    }
    const first = await pageOf("?q=Paged&role=customer");
    expect(first.total).toBe(51);
    expect(first.items).toHaveLength(50);
    const second = await pageOf("?q=Paged&role=customer&page=2");
    expect(second).toMatchObject({ total: 51, items: [{ name: "Paged 51" }] });
  });

  it("lists only the signed-in tenant's parties", async () => {
    const { clerk } = await clerkOf("lookup-clerk");
    await clerk.call("POST", "/parties", { kind: "person", name: "Nina Elsewhere" });
    expect(await names("?q=Elsewhere")).toEqual([]);
  });
});

const partyOfKind = (kind: "person" | "organisation") => addParty({ kind, name: `Related ${kind}` });

const relate = (fromId: string, body: Body) => session.call("POST", `/parties/${fromId}/relationships`, body);

describe("a party relationship", () => {
  it.each([
    ["person", "person"],
    ["person", "organisation"],
    ["organisation", "person"],
    ["organisation", "organisation"],
  ] as const)("goes from a %s to a %s, and shows on both", async (fromKind, toKind) => {
    const from = await partyOfKind(fromKind);
    const to = await partyOfKind(toKind);
    const body = { kind: "contact_for", toPartyId: to.id, startsOn: "2027-01-01" };
    const made = await relate(from.id, body);
    expect(made).toMatchObject({ status: 201, body: { data: { ...body, fromPartyId: from.id, endsOn: null } } });
    const shown = { body: { data: { relationships: [{ fromPartyId: from.id, toPartyId: to.id }] } } };
    expect(await session.call("GET", `/parties/${from.id}`)).toMatchObject(shown);
    expect(await session.call("GET", `/parties/${to.id}`)).toMatchObject(shown);
  });

  it("is ended with a date, and keeps both dates", async () => {
    const from = await partyOfKind("person");
    const to = await partyOfKind("organisation");
    const made = await relate(from.id, { kind: "works_for", toPartyId: to.id, startsOn: "2026-05-01" });
    const { id } = IdAnswerSchema.parse(made.body).data;
    const path = `/parties/${from.id}/relationships/${id}`;
    expect(await session.call("PATCH", path, { endsOn: "2027-01-10" })).toMatchObject({
      status: 200,
      body: { data: { id, kind: "works_for", startsOn: "2026-05-01", endsOn: "2027-01-10" } },
    });
    expect(await session.call("PATCH", path, { endsOn: "2026-04-30" })).toMatchObject(
      refused(409, "RELATIONSHIP_DATES"),
    );
  });

  it("never ends before it starts, or ties a party to itself", async () => {
    const from = await partyOfKind("person");
    const to = await partyOfKind("organisation");
    const dated = { kind: "works_for", startsOn: "2027-02-01" };
    expect(await relate(from.id, { ...dated, toPartyId: to.id, endsOn: "2027-01-01" })).toMatchObject(
      refused(409, "RELATIONSHIP_DATES"),
    );
    expect(await relate(from.id, { ...dated, toPartyId: from.id })).toMatchObject(refused(409, "RELATIONSHIP_SELF"));
    expect(await relate(from.id, { ...dated, toPartyId: to.id, kind: "friend_of" })).toMatchObject(
      refused(400, "VALIDATION_ERROR"),
    );
  });
});

describe("details added to a party already there", () => {
  it("keeps its new contact, address and ID number", async () => {
    const { id } = await addParty({ kind: "person", name: "Oscar" });
    const added = await Promise.all([
      session.call("POST", `/parties/${id}/contacts`, { kind: "email", value: "oscar@example.com" }),
      session.call("POST", `/parties/${id}/addresses`, { line1: "2 Harbour Road" }),
      session.call("POST", `/parties/${id}/tax-ids`, { kind: "senior", number: "SC-9009" }),
    ]);
    expect(added.map((answer) => answer.status)).toEqual([201, 201, 201]);
    expect(await session.call("GET", `/parties/${id}`)).toMatchObject({
      body: {
        data: {
          contacts: [{ kind: "email", value: "oscar@example.com" }],
          addresses: [{ line1: "2 Harbour Road" }],
          taxIds: [{ kind: "senior", number: "SC-9009" }],
        },
      },
    });
  });

  it("answers an added ID number without repeating it to staff without party.view_ids", async () => {
    const { clerk } = await clerkOf("adding-clerk");
    const made = await clerk.call("POST", "/parties", { kind: "person", name: "Pia" });
    const { id } = PartyAnswerSchema.parse(made.body).data;
    const added = await clerk.call("POST", `/parties/${id}/tax-ids`, { kind: "pwd", number: "PWD-5005" });
    expect(added.status).toBe(201);
    expect(JSON.stringify(added.body)).not.toContain("PWD-5005");
  });
});

const NOT_FOUND = { status: 404, body: { data: null, error: { code: "NOT_FOUND", message: "Not found" } } };

describe("a party route for another tenant's IDs", () => {
  it("answers not found, and changes nothing of theirs", async () => {
    const other = await test.addTenant("Across", "across@example.com");
    const theirs = await signedIn(other, "across@example.com");
    const { id } = await addParty({ kind: "person", name: "Theirs" }, theirs);
    const their = await addParty({ kind: "organisation", name: "Their Co" }, theirs);
    const tie = { kind: "works_for", startsOn: "2027-01-01" };
    const related = await theirs.call("POST", `/parties/${id}/relationships`, { ...tie, toPartyId: their.id });
    const relationshipId = IdAnswerSchema.parse(related.body).data.id;
    const mine = await addParty({ kind: "person", name: "Mine" });
    const before = await theirs.call("GET", `/parties/${id}`);
    const ends = { endsOn: "2027-02-01" };
    const answers = await Promise.all([
      session.call("GET", `/parties/${id}`),
      session.call("PATCH", `/parties/${id}`, { name: "Taken" }),
      session.call("POST", `/parties/${id}/contacts`, { kind: "phone", value: "0917" }),
      session.call("POST", `/parties/${id}/addresses`, { line1: "Road" }),
      session.call("POST", `/parties/${id}/tax-ids`, { kind: "tin", number: "1" }),
      relate(id, { ...tie, toPartyId: mine.id }),
      relate(mine.id, { ...tie, toPartyId: id }),
      session.call("PATCH", `/parties/${id}/relationships/${relationshipId}`, ends),
      session.call("PATCH", `/parties/${mine.id}/relationships/${relationshipId}`, ends),
    ]);
    expect(answers).toEqual(answers.map(() => NOT_FOUND));
    expect(await theirs.call("GET", `/parties/${id}`)).toEqual(before);
  });
});

describe("POST /parties", () => {
  it("records a person with contacts and an address, readable by ID", async () => {
    const made = await addParty({
      kind: "person",
      name: "Ana Reyes",
      givenName: "Ana",
      familyName: "Reyes",
      birthDate: "1960-03-04",
      contacts: [{ kind: "phone", value: "0917 000 0001" }],
      addresses: [{ line1: "1 Harbour Road", city: "Cebu" }],
    });
    const read = await session.call("GET", `/parties/${made.id}`);
    expect(read).toMatchObject({
      status: 200,
      body: {
        data: {
          id: made.id,
          kind: "person",
          name: "Ana Reyes",
          archived: false,
          person: { givenName: "Ana", familyName: "Reyes", birthDate: "1960-03-04" },
          organisation: null,
          contacts: [{ kind: "phone", value: "0917 000 0001" }],
          addresses: [{ line1: "1 Harbour Road", line2: null, city: "Cebu" }],
          customer: null,
        },
        error: null,
      },
    });
  });

  it("records an organisation with its legal and trade name", async () => {
    const made = await addParty({
      kind: "organisation",
      name: "Harbour Supplies",
      legalName: "Harbour Supplies Inc.",
      tradeName: "Harbour",
    });
    expect(await session.call("GET", `/parties/${made.id}`)).toMatchObject({
      body: {
        data: {
          kind: "organisation",
          person: null,
          organisation: { legalName: "Harbour Supplies Inc.", tradeName: "Harbour" },
        },
      },
    });
  });
});
