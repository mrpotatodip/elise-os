import { CreatedInviteSchema, PartySchema } from "@repo/contracts";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { z } from "zod";

import { openTestApp, PASSWORD, type TestApp } from "./harness.ts";

type Tenant = Awaited<ReturnType<TestApp["addTenant"]>>;
type Session = Awaited<ReturnType<TestApp["signIn"]>>;

const PartyAnswerSchema = z.object({ data: PartySchema });
const IdAnswerSchema = z.object({ data: z.object({ id: z.uuid() }) });

let test: TestApp;
let acme: Tenant;
let session: Session;

beforeAll(async () => {
  test = await openTestApp();
  acme = await test.addTenant("Acme", "acme@example.com");
  session = await test.signIn("acme@example.com");
  await session.call("PUT", "/me/tenant", { tenantId: acme.tenantId });
});

afterAll(async () => {
  await test.close();
});

const changesBySomeone = async () => {
  const rows = await test.query(sql`
    select table_name || ' ' || action as change from audit_log
    where tenant_id = ${acme.tenantId} and staff_id = ${acme.managerId}
    order by id`);
  return rows.map((row) => row["change"]);
};

const changesSince = async (before: number) => (await changesBySomeone()).slice(before);

const addPerson = async (name: string) => {
  const answer = await session.call("POST", "/parties", { kind: "person", name });
  return PartyAnswerSchema.parse(answer.body).data.id;
};

describe("the audit log of a party", () => {
  it("has a row for the party, its person, contact, address, ID number and customer role", async () => {
    const before = (await changesBySomeone()).length;
    await session.call("POST", "/parties", {
      kind: "person",
      name: "Audited",
      contacts: [{ kind: "phone", value: "0917 222 0001" }],
      addresses: [{ line1: "3 Harbour Road" }],
      taxIds: [{ kind: "tin", number: "987-654-321" }],
      customer: true,
    });
    expect(await changesSince(before)).toEqual([
      "parties insert",
      "party_persons insert",
      "party_contacts insert",
      "party_addresses insert",
      "party_tax_ids insert",
      "party_customers insert",
    ]);
  });

  it("has a row for an organisation, a quick add, a relationship, a group and a change of each", async () => {
    const person = await addPerson("Quinn");
    const before = (await changesBySomeone()).length;
    const made = await session.call("POST", "/parties", { kind: "organisation", name: "Quay Co" });
    const organisation = PartyAnswerSchema.parse(made.body).data.id;
    await session.call("POST", "/customers", {
      commandId: test.deps.newId(),
      partyId: test.deps.newId(),
      name: "Rey",
    });
    const tie = { kind: "contact_for", toPartyId: organisation, startsOn: "2027-01-01" };
    const related = await session.call("POST", `/parties/${person}/relationships`, tie);
    const relationshipId = IdAnswerSchema.parse(related.body).data.id;
    await session.call("PATCH", `/parties/${person}/relationships/${relationshipId}`, { endsOn: "2027-01-10" });
    const grouped = await session.call("POST", "/customer-groups", { key: "corporate", name: "Corporate" });
    const groupId = IdAnswerSchema.parse(grouped.body).data.id;
    await session.call("PUT", `/parties/${organisation}/customer`, { customerGroupId: null });
    await session.call("PUT", `/parties/${organisation}/customer`, { customerGroupId: groupId });
    await session.call("PATCH", `/customer-groups/${groupId}`, { isDefault: true });
    expect(await changesSince(before)).toEqual([
      "parties insert",
      "party_organisations insert",
      "parties insert",
      "party_persons insert",
      "party_customers insert",
      "party_relationships insert",
      "party_relationships update",
      "party_customer_groups insert",
      "party_customers insert",
      "party_customers update",
      "party_customer_groups update",
    ]);
  });

  it("keeps who changed it, when, and the row before and after", async () => {
    const partyId = await addPerson("Sol");
    await session.call("PATCH", `/parties/${partyId}`, { name: "Sol Diaz", familyName: "Diaz", archived: true });
    const rows = await test.query(sql`
      select table_name, staff_id, at is not null as timed,
        before ->> 'display_name' as name_before, after ->> 'display_name' as name_after,
        after ->> 'family_name' as family_after, after ->> 'archived' as archived_after
      from audit_log where action = 'update' and coalesce(after ->> 'id', after ->> 'party_id') = ${partyId}
      order by id`);
    const who = { staff_id: acme.managerId, timed: true };
    expect(rows).toEqual([
      {
        ...who,
        table_name: "parties",
        name_before: "Sol",
        name_after: "Sol Diaz",
        family_after: null,
        archived_after: "true",
      },
      {
        ...who,
        table_name: "party_persons",
        name_before: null,
        name_after: null,
        family_after: "Diaz",
        archived_after: null,
      },
    ]);
  });

  it("has a row for a login linked to a person by an invite", async () => {
    const added = await session.call("POST", "/staff", {
      name: "Tess",
      roleId: acme.roleId,
      storeIds: null,
      pin: "4821",
    });
    const staffId = IdAnswerSchema.parse(added.body).data.id;
    const invited = await session.call("POST", `/staff/${staffId}/invites`, { email: "tess@example.com" });
    const { token } = z.object({ data: CreatedInviteSchema }).parse(invited.body).data;
    await test.app.request("/invites/acceptance", {
      method: "POST",
      headers: { "content-type": "application/json", origin: "http://localhost" },
      body: JSON.stringify({ token, password: PASSWORD }),
    });
    const rows = await test.query(sql`
      select before ->> 'login_id' as before, after ->> 'login_id' is not null as linked from audit_log
      where table_name = 'party_persons' and action = 'update' and after ->> 'party_id' = ${staffId}`);
    expect(rows).toEqual([{ before: null, linked: true }]);
  });
});
