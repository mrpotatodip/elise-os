import { Effect } from "effect";
import { endRelationship, insertRelationship } from "@repo/db";

import type { AddRelationshipBody, Relationship, RelationshipParam } from "@repo/contracts";
import type { StaffContext, Tx } from "@repo/db";

import type { AppDeps } from "#/lib/app-deps";
import { NotFound } from "#/lib/effect-runner";
import { type WriteError, writeQuery } from "#/lib/write-query";

export const addRelationshipSvc = (
  deps: AppDeps,
  tx: Tx,
  staff: StaffContext,
  fromPartyId: string,
  body: AddRelationshipBody,
): Effect.Effect<Relationship, WriteError> => {
  const relationship = { id: deps.newId<"Relationship">(), fromPartyId, ...body };
  return writeQuery(() => insertRelationship(tx, staff.tenantId, relationship)).pipe(Effect.as(relationship));
};

export const endRelationshipSvc = (
  tx: Tx,
  staff: StaffContext,
  { partyId, relationshipId }: RelationshipParam,
  endsOn: string,
): Effect.Effect<Relationship, WriteError> =>
  Effect.gen(function* () {
    const relationship = { id: relationshipId, partyId };
    const ended = yield* writeQuery(() => endRelationship(tx, staff.tenantId, relationship, endsOn));
    if (ended === null) return yield* new NotFound();
    return ended;
  });
