import { Effect } from "effect";
import {
  endMembership,
  findMembership,
  findMembershipByNumber,
  insertMembership,
  listMemberships,
  readParty,
} from "@repo/db";

import type { CreateMembershipBody, Membership } from "@repo/contracts";
import type { StaffContext, Tx } from "@repo/db";

import type { AppDeps } from "#/lib/app-deps";
import { type DbError, dbQuery, NotFound, Refused } from "#/lib/effect-runner";
import type { WriteError } from "#/lib/write-query";

import { writeQuery } from "./golf-write-query";

export const listMembershipsSvc = (tx: Tx, staff: StaffContext): Effect.Effect<Membership[], DbError> =>
  dbQuery(() => listMemberships(tx, staff.tenantId));

// -----
// The holder is a customer who is a person. A number that was ever used is
// refused by name, so the manager can see whose it is.
// -----
export const createMembershipSvc = (
  tx: Tx,
  staff: StaffContext,
  newId: AppDeps["newId"],
  { partyId, number }: CreateMembershipBody,
): Effect.Effect<Membership, WriteError> =>
  Effect.gen(function* () {
    const { tenantId } = staff;
    const party = yield* dbQuery(() => readParty(tx, tenantId, partyId));
    if (party === null) return yield* new NotFound();
    if (party.kind !== "person" || party.customer === null) {
      const message = "A member is a customer who is a person";
      return yield* new Refused({ status: 409, code: "MEMBER_NOT_PERSON_CUSTOMER", message });
    }
    const holder = yield* dbQuery(() => findMembershipByNumber(tx, tenantId, number));
    if (holder !== null) {
      const message = `${holder.number} belongs to ${holder.name}`;
      return yield* new Refused({ status: 409, code: "MEMBER_NUMBER_TAKEN", message });
    }
    const id = newId<"Membership">();
    yield* writeQuery(() => insertMembership(tx, tenantId, { id, partyId, number }));
    return { id, partyId, name: party.name, number, status: "active" as const };
  });

// -----
// Ending one that has ended changes nothing.
// -----
export const endMembershipSvc = (
  tx: Tx,
  staff: StaffContext,
  membershipId: string,
): Effect.Effect<Membership, WriteError> =>
  Effect.gen(function* () {
    const { tenantId } = staff;
    const membership = yield* dbQuery(() => findMembership(tx, tenantId, membershipId));
    if (membership === null) return yield* new NotFound();
    if (membership.status === "ended") return membership;
    yield* writeQuery(() => endMembership(tx, tenantId, membershipId));
    return { ...membership, status: "ended" as const };
  });
