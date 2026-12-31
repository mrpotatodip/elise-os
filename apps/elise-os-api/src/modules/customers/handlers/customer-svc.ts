import { Effect } from "effect";
import { parseId } from "@repo/core";
import { claimCommand, insertParty, searchCustomers } from "@repo/db";
import { QuickAddedCustomerSchema } from "@repo/contracts";

import type { PartyListItem, QuickAddCustomerBody, QuickAddedCustomer } from "@repo/contracts";
import type { StaffContext, Tx } from "@repo/db";

import { type DbError, dbQuery, Refused } from "#/lib/effect-runner";
import { type WriteError, writeQuery } from "#/lib/write-query";

export const findCustomersSvc = (tx: Tx, staff: StaffContext, text: string): Effect.Effect<PartyListItem[], DbError> =>
  dbQuery(() => searchCustomers(tx, staff.tenantId, text));

export const quickAddCustomerSvc = (
  tx: Tx,
  staff: StaffContext,
  { commandId, partyId, name }: QuickAddCustomerBody,
): Effect.Effect<QuickAddedCustomer, WriteError> =>
  Effect.gen(function* () {
    const answer = { id: partyId, name };
    const first = yield* dbQuery(() => claimCommand(tx, staff.tenantId, parseId<"Command">(commandId), answer));
    if (first !== null) {
      const sent = QuickAddedCustomerSchema.safeParse(first);
      if (sent.success && sent.data.id === partyId) return sent.data;
      return yield* new Refused({ status: 409, code: "COMMAND_ID_TAKEN", message: "Another command has this ID" });
    }
    const person = { givenName: null, familyName: null, birthDate: null };
    const party = { id: partyId, displayName: name, kind: "person" as const, person };
    const record = { party, contacts: [], addresses: [], taxIds: [], customer: true };
    yield* writeQuery(() => insertParty(tx, staff.tenantId, record));
    return answer;
  });
