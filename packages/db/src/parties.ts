import { and, asc, count, desc, eq, exists, ilike, or, sql } from "drizzle-orm";

import type { Id } from "@repo/core";

import { defaultCustomerGroup } from "./customer-groups.ts";
import type { Tx } from "./database.ts";
import {
  parties,
  partyAddresses,
  partyContacts,
  partyCustomers,
  partyOrganisations,
  partyPersons,
  partyRelationships,
  partyTaxIds,
} from "./schema/index.ts";

type Owned<Table extends { $inferInsert: object }> = Omit<Table["$inferInsert"], "tenantId">;

export type NewParty = Pick<typeof parties.$inferInsert, "id" | "displayName"> &
  (
    | { readonly kind: "person"; readonly person: Omit<Owned<typeof partyPersons>, "partyId" | "loginId"> }
    | { readonly kind: "organisation"; readonly organisation: Omit<Owned<typeof partyOrganisations>, "partyId"> }
  );

export type NewContact = Owned<typeof partyContacts>;
export type NewAddress = Owned<typeof partyAddresses>;
export type NewTaxId = Owned<typeof partyTaxIds>;

export type PartyRecord = {
  readonly party: NewParty;
  readonly contacts: readonly NewContact[];
  readonly addresses: readonly NewAddress[];
  readonly taxIds: readonly NewTaxId[];
  readonly customer: boolean;
};

export async function insertContacts(tx: Tx, tenantId: Id<"Tenant">, contacts: readonly NewContact[]): Promise<void> {
  if (contacts.length === 0) return;
  await tx.insert(partyContacts).values(contacts.map((contact) => ({ tenantId, ...contact })));
}

export async function insertAddresses(tx: Tx, tenantId: Id<"Tenant">, addresses: readonly NewAddress[]): Promise<void> {
  if (addresses.length === 0) return;
  await tx.insert(partyAddresses).values(addresses.map((address) => ({ tenantId, ...address })));
}

export async function insertTaxIds(tx: Tx, tenantId: Id<"Tenant">, taxIds: readonly NewTaxId[]): Promise<void> {
  if (taxIds.length === 0) return;
  await tx.insert(partyTaxIds).values(taxIds.map((taxId) => ({ tenantId, ...taxId })));
}

export async function insertParty(tx: Tx, tenantId: Id<"Tenant">, record: PartyRecord): Promise<void> {
  const { party } = record;
  const { id: partyId, kind, displayName } = party;
  await tx.insert(parties).values({ tenantId, id: partyId, kind, displayName });
  if (party.kind === "person") await tx.insert(partyPersons).values({ tenantId, partyId, ...party.person });
  else await tx.insert(partyOrganisations).values({ tenantId, partyId, ...party.organisation });
  await insertContacts(tx, tenantId, record.contacts);
  await insertAddresses(tx, tenantId, record.addresses);
  await insertTaxIds(tx, tenantId, record.taxIds);
  if (record.customer) await tx.insert(partyCustomers).values({ tenantId, partyId });
}

export type PartyChange = {
  readonly party: Partial<Pick<typeof parties.$inferInsert, "displayName" | "archived">>;
  readonly person: Partial<Omit<Owned<typeof partyPersons>, "partyId" | "loginId">>;
  readonly organisation: Partial<Omit<Owned<typeof partyOrganisations>, "partyId">>;
};

const changesSomething = (fields: PartyChange[keyof PartyChange]) => Object.keys(fields).length > 0;

export async function updateParty(tx: Tx, tenantId: Id<"Tenant">, partyId: string, change: PartyChange) {
  if (changesSomething(change.party)) {
    await tx
      .update(parties)
      .set(change.party)
      .where(and(eq(parties.tenantId, tenantId), eq(parties.id, partyId)));
  }
  if (changesSomething(change.person)) {
    await tx
      .update(partyPersons)
      .set(change.person)
      .where(and(eq(partyPersons.tenantId, tenantId), eq(partyPersons.partyId, partyId)));
  }
  if (changesSomething(change.organisation)) {
    await tx
      .update(partyOrganisations)
      .set(change.organisation)
      .where(and(eq(partyOrganisations.tenantId, tenantId), eq(partyOrganisations.partyId, partyId)));
  }
}

type Match = "phone" | "email" | "taxId";
type Duplicate = { readonly partyId: string; readonly name: string; readonly matched: Match[] };

async function matchingContacts(tx: Tx, tenantId: Id<"Tenant">, contacts: readonly NewContact[]) {
  if (contacts.length === 0) return [];
  const same = contacts.map(({ kind, matchKey }) =>
    and(eq(partyContacts.kind, kind), eq(partyContacts.matchKey, matchKey)),
  );
  return tx
    .select({ partyId: partyContacts.partyId, name: parties.displayName, matched: partyContacts.kind })
    .from(partyContacts)
    .innerJoin(parties, and(eq(parties.tenantId, partyContacts.tenantId), eq(parties.id, partyContacts.partyId)))
    .where(and(eq(partyContacts.tenantId, tenantId), or(...same)))
    .orderBy(asc(partyContacts.partyId), desc(partyContacts.kind));
}

async function matchingTaxIds(tx: Tx, tenantId: Id<"Tenant">, taxIds: readonly NewTaxId[]) {
  if (taxIds.length === 0) return [];
  const same = taxIds.map(({ kind, matchKey }) => and(eq(partyTaxIds.kind, kind), eq(partyTaxIds.matchKey, matchKey)));
  return tx
    .select({ partyId: partyTaxIds.partyId, name: parties.displayName })
    .from(partyTaxIds)
    .innerJoin(parties, and(eq(parties.tenantId, partyTaxIds.tenantId), eq(parties.id, partyTaxIds.partyId)))
    .where(and(eq(partyTaxIds.tenantId, tenantId), or(...same)))
    .orderBy(asc(partyTaxIds.partyId));
}

export async function findDuplicates(tx: Tx, tenantId: Id<"Tenant">, record: PartyRecord): Promise<Duplicate[]> {
  const contacts = await matchingContacts(tx, tenantId, record.contacts);
  const taxIds = await matchingTaxIds(tx, tenantId, record.taxIds);
  const found = new Map<string, Duplicate>();
  const rows = [...contacts, ...taxIds.map((row) => ({ ...row, matched: "taxId" as const }))];
  for (const { partyId, name, matched } of rows) {
    const duplicate = found.get(partyId) ?? { partyId, name, matched: [] };
    if (!duplicate.matched.includes(matched)) duplicate.matched.push(matched);
    found.set(partyId, duplicate);
  }
  return [...found.values()];
}

const LOOKUP_LIMIT = 50;

const lookupColumns = { id: parties.id, kind: parties.kind, name: parties.displayName };

const namedLike = (tenantId: Id<"Tenant">, text: string) => {
  const literal = text.replaceAll(/[%\\_]/gu, "\\$&");
  return and(eq(parties.tenantId, tenantId), eq(parties.archived, false), ilike(parties.displayName, `%${literal}%`));
};

const isCustomer = and(eq(partyCustomers.tenantId, parties.tenantId), eq(partyCustomers.partyId, parties.id));

export function searchCustomers(tx: Tx, tenantId: Id<"Tenant">, text: string) {
  return tx
    .select(lookupColumns)
    .from(parties)
    .innerJoin(partyCustomers, isCustomer)
    .where(namedLike(tenantId, text))
    .orderBy(asc(parties.displayName), asc(parties.id))
    .limit(LOOKUP_LIMIT);
}

type PartyFilter = {
  readonly text: string;
  readonly customersOnly: boolean;
  readonly page: number;
  readonly pageSize: number;
};

export async function listParties(tx: Tx, tenantId: Id<"Tenant">, filter: PartyFilter) {
  const { text, customersOnly, page, pageSize } = filter;
  const customers = tx
    .select({ found: sql`1` })
    .from(partyCustomers)
    .where(isCustomer);
  const matching = and(namedLike(tenantId, text), customersOnly ? exists(customers) : undefined);
  const items = await tx
    .select(lookupColumns)
    .from(parties)
    .where(matching)
    .orderBy(asc(parties.displayName), asc(parties.id))
    .limit(pageSize)
    .offset((page - 1) * pageSize);
  const [counted] = await tx.select({ total: count() }).from(parties).where(matching);
  return { items, total: counted?.total ?? 0 };
}

const relationshipColumns = {
  id: partyRelationships.id,
  kind: partyRelationships.kind,
  fromPartyId: partyRelationships.fromPartyId,
  toPartyId: partyRelationships.toPartyId,
  startsOn: partyRelationships.startsOn,
  endsOn: partyRelationships.endsOn,
};

const endsAt = (partyId: string) =>
  or(eq(partyRelationships.fromPartyId, partyId), eq(partyRelationships.toPartyId, partyId));

export type NewRelationship = Owned<typeof partyRelationships>;

export async function insertRelationship(tx: Tx, tenantId: Id<"Tenant">, relationship: NewRelationship) {
  await tx.insert(partyRelationships).values({ tenantId, ...relationship });
}

export async function endRelationship(
  tx: Tx,
  tenantId: Id<"Tenant">,
  relationship: { readonly id: string; readonly partyId: string },
  endsOn: string,
) {
  const { id, partyId } = relationship;
  const [ended] = await tx
    .update(partyRelationships)
    .set({ endsOn })
    .where(and(eq(partyRelationships.tenantId, tenantId), eq(partyRelationships.id, id), endsAt(partyId)))
    .returning(relationshipColumns);
  return ended ?? null;
}

export async function readParty(tx: Tx, tenantId: Id<"Tenant">, partyId: string) {
  const [party] = await tx
    .select({ id: parties.id, kind: parties.kind, name: parties.displayName, archived: parties.archived })
    .from(parties)
    .where(and(eq(parties.tenantId, tenantId), eq(parties.id, partyId)));
  if (party === undefined) return null;
  const [person] = await tx
    .select({
      givenName: partyPersons.givenName,
      familyName: partyPersons.familyName,
      birthDate: partyPersons.birthDate,
    })
    .from(partyPersons)
    .where(and(eq(partyPersons.tenantId, tenantId), eq(partyPersons.partyId, partyId)));
  const [organisation] = await tx
    .select({ legalName: partyOrganisations.legalName, tradeName: partyOrganisations.tradeName })
    .from(partyOrganisations)
    .where(and(eq(partyOrganisations.tenantId, tenantId), eq(partyOrganisations.partyId, partyId)));
  const contacts = await tx
    .select({ id: partyContacts.id, kind: partyContacts.kind, value: partyContacts.value })
    .from(partyContacts)
    .where(and(eq(partyContacts.tenantId, tenantId), eq(partyContacts.partyId, partyId)))
    .orderBy(asc(partyContacts.id));
  const addresses = await tx
    .select({
      id: partyAddresses.id,
      line1: partyAddresses.line1,
      line2: partyAddresses.line2,
      city: partyAddresses.city,
      province: partyAddresses.province,
      postalCode: partyAddresses.postalCode,
      country: partyAddresses.country,
    })
    .from(partyAddresses)
    .where(and(eq(partyAddresses.tenantId, tenantId), eq(partyAddresses.partyId, partyId)))
    .orderBy(asc(partyAddresses.id));
  const taxIds = await tx
    .select({ id: partyTaxIds.id, kind: partyTaxIds.kind, number: partyTaxIds.number })
    .from(partyTaxIds)
    .where(and(eq(partyTaxIds.tenantId, tenantId), eq(partyTaxIds.partyId, partyId)))
    .orderBy(asc(partyTaxIds.id));
  const relationships = await tx
    .select(relationshipColumns)
    .from(partyRelationships)
    .where(and(eq(partyRelationships.tenantId, tenantId), endsAt(partyId)))
    .orderBy(asc(partyRelationships.startsOn), asc(partyRelationships.id));
  const [customer] = await tx
    .select({ groupId: partyCustomers.customerGroupId })
    .from(partyCustomers)
    .where(and(eq(partyCustomers.tenantId, tenantId), eq(partyCustomers.partyId, partyId)));
  const fallback = await defaultCustomerGroup(tx, tenantId);
  return {
    ...party,
    person: person ?? null,
    organisation: organisation ?? null,
    contacts,
    addresses,
    taxIds,
    relationships,
    customer:
      customer === undefined ? null : { groupId: customer.groupId, resolvedGroupId: customer.groupId ?? fallback },
  };
}
