import { Effect } from "effect";
import { insertRole, listRoles } from "@repo/db";

import type { CreatePermissionRoleBody, PermissionRole } from "@repo/contracts";
import type { StaffContext, Tx } from "@repo/db";

import type { AppDeps } from "#/lib/app-deps";
import { type DbError, dbQuery } from "#/lib/effect-runner";
import { requireHeld } from "#/lib/require-held";
import { type WriteError, writeQuery } from "#/lib/write-query";

export const listPermissionRolesSvc = (tx: Tx, staff: StaffContext): Effect.Effect<PermissionRole[], DbError> =>
  dbQuery(() => listRoles(tx, staff.tenantId));

export const createPermissionRoleSvc = (
  deps: AppDeps,
  tx: Tx,
  staff: StaffContext,
  { name, permissions }: CreatePermissionRoleBody,
): Effect.Effect<PermissionRole, WriteError> =>
  Effect.gen(function* () {
    yield* requireHeld(staff, permissions);
    const role = { id: deps.newId<"Role">(), name, permissions };
    yield* writeQuery(() => insertRole(tx, staff.tenantId, role));
    return role;
  });
