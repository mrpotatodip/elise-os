import { Effect } from "effect";
import { findCaddie, insertCaddie, insertParty, listCaddies, updateCaddie, updateParty } from "@repo/db";

import type { Caddie, CreateCaddieBody, UpdateCaddieBody } from "@repo/contracts";
import type { CaddieChange, StaffContext, Tx } from "@repo/db";

import type { AppDeps } from "#/lib/app-deps";
import { type DbError, dbQuery, NotFound, Refused } from "#/lib/effect-runner";
import type { WriteError } from "#/lib/write-query";

import { writeQuery } from "./golf-write-query";

export const listCaddiesSvc = (tx: Tx, staff: StaffContext): Effect.Effect<Caddie[], DbError> =>
  dbQuery(() => listCaddies(tx, staff.tenantId));

// -----
// A new caddie is a new person party with the caddie role, and no other role.
// -----
export const createCaddieSvc = (
  tx: Tx,
  staff: StaffContext,
  newId: AppDeps["newId"],
  { name, number }: CreateCaddieBody,
): Effect.Effect<Caddie, WriteError> =>
  Effect.gen(function* () {
    const { tenantId } = staff;
    const id = newId<"Party">();
    const person = { givenName: null, familyName: null, birthDate: null };
    const party = { id, displayName: name, kind: "person" as const, person };
    const record = { party, contacts: [], addresses: [], taxIds: [], customer: false };
    yield* writeQuery(() => insertParty(tx, tenantId, record));
    yield* writeQuery(() => insertCaddie(tx, tenantId, { partyId: id, number }));
    return { id, name, number, status: "active" as const };
  });

export const updateCaddieSvc = (
  tx: Tx,
  staff: StaffContext,
  caddieId: string,
  { name, number, status }: UpdateCaddieBody,
): Effect.Effect<Caddie, WriteError> =>
  Effect.gen(function* () {
    const { tenantId } = staff;
    const change: CaddieChange = {};
    if (number !== undefined) change.number = number;
    if (status !== undefined) change.status = status;
    const caddie = yield* dbQuery(() => findCaddie(tx, tenantId, caddieId));
    if (caddie === null) return yield* new NotFound();
    if (name !== undefined) {
      const party = { party: { displayName: name }, person: {}, organisation: {} };
      yield* writeQuery(() => updateParty(tx, tenantId, caddieId, party));
    }
    yield* writeQuery(() => updateCaddie(tx, tenantId, caddieId, change));
    return { ...caddie, ...change, name: name ?? caddie.name };
  });

export const requireActiveCaddie = (
  tx: Tx,
  tenantId: StaffContext["tenantId"],
  caddieId: string,
): Effect.Effect<void, DbError | NotFound | Refused> =>
  Effect.gen(function* () {
    const caddie = yield* dbQuery(() => findCaddie(tx, tenantId, caddieId));
    if (caddie === null) return yield* new NotFound();
    if (caddie.status !== "active") {
      const message = "This caddie is no longer active";
      return yield* new Refused({ status: 409, code: "CADDIE_NOT_ACTIVE", message });
    }
  });
