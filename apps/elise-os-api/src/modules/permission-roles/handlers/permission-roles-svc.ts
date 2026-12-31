import { Effect } from "effect";
import { insertRole, listRoles, lockRole, updateRole } from "@repo/db";

import type { CreatePermissionRoleBody, PermissionRole, UpdatePermissionRoleBody } from "@repo/contracts";
import type { StaffContext, Tx } from "@repo/db";

import type { AppDeps } from "#/lib/app-deps";
import { type DbError, dbQuery, NotFound } from "#/lib/effect-runner";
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

export const updatePermissionRoleSvc = (
  tx: Tx,
  staff: StaffContext,
  roleId: string,
  { name, permissions }: UpdatePermissionRoleBody,
): Effect.Effect<PermissionRole, WriteError> =>
  Effect.gen(function* () {
    const held = yield* dbQuery(() => lockRole(tx, staff.tenantId, roleId));
    if (held === null) return yield* new NotFound();
    yield* requireHeld(staff, [...held.permissions, ...(permissions ?? [])]);
    const role = { id: held.id, name: name ?? held.name, permissions: permissions ?? held.permissions };
    yield* writeQuery(() => updateRole(tx, staff.tenantId, role));
    return role;
  });
