import { Effect } from "effect";
import { insertCustomerGroup, listCustomerGroups, setDefaultCustomerGroup } from "@repo/db";

import type { CreateCustomerGroupBody, CustomerGroup } from "@repo/contracts";
import type { StaffContext, Tx } from "@repo/db";

import type { AppDeps } from "#/lib/app-deps";
import { type DbError, dbQuery, NotFound } from "#/lib/effect-runner";
import { type WriteError, writeQuery } from "#/lib/write-query";

export const listCustomerGroupsSvc = (tx: Tx, staff: StaffContext): Effect.Effect<CustomerGroup[], DbError> =>
  dbQuery(() => listCustomerGroups(tx, staff.tenantId));

export const createCustomerGroupSvc = (
  tx: Tx,
  staff: StaffContext,
  newId: AppDeps["newId"],
  body: CreateCustomerGroupBody,
): Effect.Effect<CustomerGroup, WriteError> => {
  const group = { id: newId<"CustomerGroup">(), ...body };
  return writeQuery(() => insertCustomerGroup(tx, staff.tenantId, group)).pipe(Effect.as(group));
};

export const makeDefaultCustomerGroupSvc = (
  tx: Tx,
  staff: StaffContext,
  groupId: string,
): Effect.Effect<CustomerGroup, WriteError> =>
  Effect.gen(function* () {
    const group = yield* writeQuery(() => setDefaultCustomerGroup(tx, staff.tenantId, groupId));
    if (group === null) return yield* new NotFound();
    return group;
  });
