import { Effect } from "effect";
import { z } from "zod";
import { findStore, findSyncAction, listOpenSyncActions, setSyncActionResolved } from "@repo/db";

import type { ResolvedSyncAction, ResolveSyncActionBody, SyncAction } from "@repo/contracts";
import type { StaffContext, Tx } from "@repo/db";

import type { AppDeps } from "#/lib/app-deps";
import { type DbError, dbQuery, NotFound } from "#/lib/effect-runner";

export const listSyncActionsSvc = (
  tx: Tx,
  staff: StaffContext,
  storeId: string,
): Effect.Effect<SyncAction[], DbError | NotFound> =>
  Effect.gen(function* () {
    const { tenantId, storeIds } = staff;
    const store = yield* dbQuery(() => findStore(tx, tenantId, storeIds, storeId));
    if (store === null) return yield* new NotFound();
    const actions = yield* dbQuery(() => listOpenSyncActions(tx, tenantId, storeId));
    return actions.map(
      ({ commandId, type, outcome, code, flags, staffId, terminalId, occurredAt, receivedAt, command }) => ({
        commandId,
        type,
        outcome,
        code,
        flags,
        staffId,
        terminalId,
        occurredAt: occurredAt.toISOString(),
        receivedAt: receivedAt.toISOString(),
        command: z.record(z.string(), z.json()).parse(command),
      }),
    );
  });

// -----
// Row-level security hides another store's action from a staff member whose
// role does not reach it, so it is not found.
// -----
export const resolveSyncActionSvc = (
  deps: AppDeps,
  tx: Tx,
  staff: StaffContext,
  commandId: string,
  { note }: ResolveSyncActionBody,
): Effect.Effect<ResolvedSyncAction, DbError | NotFound> =>
  Effect.gen(function* () {
    const { tenantId, staffId } = staff;
    const action = yield* dbQuery(() => findSyncAction(tx, tenantId, commandId));
    if (action === null) return yield* new NotFound();
    const at = new Date(deps.now());
    const resolution = { resolvedBy: staffId, resolvedAt: at, resolutionNote: note };
    const done = yield* dbQuery(() => setSyncActionResolved(tx, tenantId, commandId, resolution));
    if (!done) return yield* new NotFound();
    return { commandId, status: "resolved", note, resolvedBy: staffId, resolvedAt: at.toISOString() };
  });
