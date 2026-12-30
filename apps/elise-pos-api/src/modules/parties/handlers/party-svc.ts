import { Effect } from "effect";
import { PARTY_PAGE_SIZE } from "@repo/contracts";
import { findDuplicates, insertParty, listParties, readParty, updateParty } from "@repo/db";

import type { CreatedParty, CreatePartyBody, Party, PartyListQuery, PartyPage, UpdatePartyBody } from "@repo/contracts";
import type { NewParty, StaffContext, Tx } from "@repo/db";

import type { AppDeps } from "#/lib/app-deps";
import { type DbError, dbQuery, NotFound, Refused } from "#/lib/effect-runner";

import { toAddress, toContact, toTaxId } from "./party-rows";

export const listPartiesSvc = (
  tx: Tx,
  staff: StaffContext,
  { q = "", role, page }: PartyListQuery,
): Effect.Effect<PartyPage, DbError> =>
  dbQuery(() => {
    const filter = { text: q, customersOnly: role === "customer", page, pageSize: PARTY_PAGE_SIZE };
    return listParties(tx, staff.tenantId, filter);
  });

export const getPartySvc = (tx: Tx, staff: StaffContext, partyId: string): Effect.Effect<Party, DbError | NotFound> =>
  Effect.gen(function* () {
    const party = yield* dbQuery(() => readParty(tx, staff.tenantId, partyId));
    if (party === null) return yield* new NotFound();
    if (staff.permissions.includes("party.view_ids")) return party;
    const { taxIds: _taxIds, ...rest } = party;
    return rest;
  });

const definedOnly = <Fields extends Record<string, string | boolean | null | undefined>>(fields: Fields) =>
  Object.fromEntries(Object.entries(fields).filter(([, value]) => value !== undefined));

export const updatePartySvc = (
  tx: Tx,
  staff: StaffContext,
  partyId: string,
  body: UpdatePartyBody,
): Effect.Effect<Party, DbError | NotFound | Refused> =>
  Effect.gen(function* () {
    const { kind } = yield* getPartySvc(tx, staff, partyId);
    const { name, archived, givenName, familyName, birthDate, legalName, tradeName } = body;
    const person = definedOnly({ givenName, familyName, birthDate });
    const organisation = definedOnly({ legalName, tradeName });
    const others = kind === "person" ? organisation : person;
    if (Object.keys(others).length > 0) {
      const message = "These names belong to the other kind of party";
      return yield* new Refused({ status: 422, code: "WRONG_PARTY_KIND", message });
    }
    const change = { party: definedOnly({ displayName: name, archived }), person, organisation };
    yield* dbQuery(() => updateParty(tx, staff.tenantId, partyId, change));
    return yield* getPartySvc(tx, staff, partyId);
  });

const toNewParty = (id: string, body: CreatePartyBody): NewParty => {
  const header = { id, displayName: body.name };
  if (body.kind === "person") {
    const { givenName, familyName, birthDate } = body;
    return { ...header, kind: body.kind, person: { givenName, familyName, birthDate } };
  }
  const { legalName, tradeName } = body;
  return { ...header, kind: body.kind, organisation: { legalName, tradeName } };
};

export const createPartySvc = (
  deps: AppDeps,
  tx: Tx,
  staff: StaffContext,
  body: CreatePartyBody,
): Effect.Effect<CreatedParty, DbError | NotFound> =>
  Effect.gen(function* () {
    const partyId = deps.newId<"Party">();
    const contacts = body.contacts.map((contact) => toContact(deps, partyId, contact));
    const addresses = body.addresses.map((address) => toAddress(deps, partyId, address));
    const taxIds = body.taxIds.map((taxId) => toTaxId(deps, partyId, taxId));
    const record = { party: toNewParty(partyId, body), contacts, addresses, taxIds, customer: body.customer };
    const duplicates = yield* dbQuery(() => findDuplicates(tx, staff.tenantId, record));
    yield* dbQuery(() => insertParty(tx, staff.tenantId, record));
    return { ...(yield* getPartySvc(tx, staff, partyId)), duplicates };
  });
