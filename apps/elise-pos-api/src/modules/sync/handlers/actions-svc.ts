import { Effect } from "effect";
import { z } from "zod";
import {
  findStore,
  findSyncAction,
  listOpenSyncActions,
  listResolvedSyncActions,
  setSyncActionResolved,
} from "@repo/db";

import { RESOLVED_SYNC_ACTIONS_LIMIT } from "@repo/contracts";

import type { ResolvedSyncAction, ResolveSyncActionBody, SyncAction, SyncActionQuery } from "@repo/contracts";
import type { StaffContext, Tx } from "@repo/db";

import type { AppDeps } from "#/lib/app-deps";
import { type DbError, dbQuery, NotFound } from "#/lib/effect-runner";

type ResolutionColumns = {
  readonly resolutionNote: string | null;
  readonly resolvedByName: string | null;
  readonly resolvedAt: Date | null;
};

const resolutionOf = ({ resolutionNote, resolvedByName, resolvedAt }: ResolutionColumns): SyncAction["resolution"] =>
  resolutionNote === null || resolvedByName === null || resolvedAt === null
    ? null
    : { note: resolutionNote, resolvedByName, resolvedAt: resolvedAt.toISOString() };

export const listSyncActionsSvc = (
  tx: Tx,
  staff: StaffContext,
  storeId: string,
  status: SyncActionQuery["status"],
): Effect.Effect<SyncAction[], DbError | NotFound> =>
  Effect.gen(function* () {
    const { tenantId, storeIds } = staff;
    const store = yield* dbQuery(() => findStore(tx, tenantId, storeIds, storeId));
    if (store === null) return yield* new NotFound();
    const actions = yield* dbQuery(() =>
      status === "open"
        ? listOpenSyncActions(tx, tenantId, storeId)
        : listResolvedSyncActions(tx, tenantId, storeId, RESOLVED_SYNC_ACTIONS_LIMIT),
    );
    return actions.map((action) => ({
      commandId: action.commandId,
      type: action.type,
      outcome: action.outcome,
      code: action.code,
      flags: action.flags,
      staffId: action.staffId,
      staffName: action.staffName,
      terminalId: action.terminalId,
      terminalCode: action.terminalCode,
      occurredAt: action.occurredAt.toISOString(),
      receivedAt: action.receivedAt.toISOString(),
      command: z.record(z.string(), z.json()).parse(action.command),
      resolution: resolutionOf(action),
    }));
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
