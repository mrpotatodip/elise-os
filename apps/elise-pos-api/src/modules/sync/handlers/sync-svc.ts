import { Effect } from "effect";
import { z } from "zod";
import { isStaffActive, parseId, parseInstant } from "@repo/core";
import {
  findSigningStaff,
  findSyncAction,
  insertSyncAction,
  lockSyncingTerminal,
  setStaffSetting,
  setSyncedPriceVersion,
} from "@repo/db";

import type { QueuedCommand, SyncResult } from "@repo/contracts";
import type { StaffContext, TerminalRef, Tx } from "@repo/db";

import type { AppDeps } from "#/lib/app-deps";
import { dbQuery, inSavepoint, Refused } from "#/lib/effect-runner";
import { isBadData, type WriteError } from "#/lib/write-query";

import { applyCommandSvc } from "./apply-svc";

type Verdict = Pick<SyncResult, "outcome" | "code" | "flags">;

const FAILED = "COMMAND_FAILED";

// -----
// Money taken or counted is recorded whoever signed it: its signer is only
// flagged.
// -----
const MONEY: ReadonlySet<string> = new Set(["shift.open", "shift.close", "payment.record"]);

type SyncBatch = { readonly heldPriceVersion?: number | undefined; readonly commands: readonly QueuedCommand[] };

const refusedWith = (code: string): Verdict => ({ outcome: "refused", code, flags: [] });

// -----
// Who signed the command, judged at the time they signed it. A code here names
// why the signer could not.
// -----
const signerOf = (tx: Tx, { tenantId, storeId }: TerminalRef, command: QueuedCommand, at: number) =>
  Effect.gen(function* () {
    const found = yield* dbQuery(() => findSigningStaff(tx, tenantId, command.staffId));
    if (found === null) return { staff: null, code: "STAFF_NOT_ALLOWED" };
    const staff: StaffContext = {
      tenantId,
      staffId: parseId<"Staff">(command.staffId),
      storeIds: [storeId],
      permissions: found.permissions,
    };
    if (found.storeIds !== null && !found.storeIds.includes(storeId)) return { staff, code: "STAFF_NOT_ALLOWED" };
    const endedAt = found.endedAt === null ? null : parseInstant(found.endedAt.getTime());
    return { staff, code: isStaffActive(endedAt, parseInstant(at)) ? null : "STAFF_ENDED" };
  });

// -----
// A command that sells carries the price data version the device sold on.
// -----
const PricedSchema = z.object({ body: z.object({ priceDataVersion: z.int() }) });

const staleData = (command: QueuedCommand, synced: number | null) => {
  const priced = PricedSchema.safeParse(command);
  return priced.success && synced !== null && priced.data.body.priceDataVersion < synced;
};

type Apply = (savepoint: Tx) => Effect.Effect<string[], WriteError>;

// -----
// Each command runs in its own savepoint, so a refused one leaves nothing
// behind and the rest of the batch goes on.
// -----
const verdictOf = (tx: Tx, signerCode: string | null, apply: Apply): Effect.Effect<Verdict, WriteError> =>
  inSavepoint((run: (savepoint: Tx) => Promise<string[]>) => tx.transaction(run), apply).pipe(
    Effect.map((flags): Verdict => ({
      outcome: "sent",
      code: null,
      flags: signerCode === null ? flags : [signerCode, ...flags],
    })),
    Effect.catchTags({
      NotFound: () => Effect.succeed(refusedWith("NOT_FOUND")),
      Refused: (refused) => Effect.succeed(refusedWith(refused.code)),
      DbError: (failure) => (isBadData(failure) ? Effect.succeed(refusedWith(FAILED)) : Effect.fail(failure)),
    }),
    Effect.catchDefect(() => Effect.succeed(refusedWith(FAILED))),
  );

const judge = (
  deps: AppDeps,
  tx: Tx,
  terminal: TerminalRef,
  synced: number | null,
  command: QueuedCommand,
  at: number,
): Effect.Effect<Verdict, WriteError> =>
  Effect.gen(function* () {
    const { staff, code } = yield* signerOf(tx, terminal, command, at);
    const money = MONEY.has(command.type);
    if (staff === null || (code !== null && !money)) return refusedWith(code ?? "STAFF_NOT_ALLOWED");
    if (staleData(command, synced)) return refusedWith("PRICE_DATA_STALE");
    const then = { ...deps, now: () => parseInstant(at) };
    return yield* verdictOf(tx, code, (savepoint) =>
      Effect.gen(function* () {
        yield* dbQuery(() => setStaffSetting(savepoint, staff.staffId));
        return yield* applyCommandSvc(then, savepoint, terminal, staff, command);
      }),
    );
  });

// -----
// Postgres stores no NUL character, so the record of a command drops them.
// -----
const NulFreeSchema = z.string().transform((text) => text.replaceAll("\u0000", ""));

const storable = (command: QueuedCommand) =>
  z
    .record(z.string(), z.json())
    .parse(
      JSON.parse(
        JSON.stringify(command, (_, value: z.core.util.JSONType) => NulFreeSchema.safeParse(value).data ?? value),
      ),
    );

const sendOne = (
  deps: AppDeps,
  tx: Tx,
  terminal: TerminalRef,
  synced: number | null,
  command: QueuedCommand,
): Effect.Effect<SyncResult, WriteError> =>
  Effect.gen(function* () {
    const { tenantId, storeId } = terminal;
    const { commandId } = command;
    const first = yield* dbQuery(() => findSyncAction(tx, tenantId, commandId));
    if (first !== null) return { commandId, outcome: first.outcome, code: first.code, flags: first.flags };
    // -----
    // A device clock ahead of the server's never dates anything in the future.
    // -----
    const receivedAt = deps.now();
    const at = Math.max(0, Math.min(Date.parse(command.at), receivedAt));
    const verdict = yield* judge(deps, tx, terminal, synced, command, at);
    const action = {
      commandId,
      storeId,
      terminalId: terminal.id,
      staffId: command.staffId,
      type: command.type,
      command: storable(command),
      occurredAt: new Date(at),
      receivedAt: new Date(receivedAt),
      ...verdict,
    };
    yield* dbQuery(() => insertSyncAction(tx, tenantId, action));
    return { commandId, ...verdict };
  });

export const sendCommandsSvc = (
  deps: AppDeps,
  tx: Tx,
  terminal: TerminalRef,
  { heldPriceVersion, commands }: SyncBatch,
): Effect.Effect<SyncResult[], WriteError> =>
  Effect.gen(function* () {
    const locked = yield* dbQuery(() => lockSyncingTerminal(tx, terminal));
    if (locked === null) {
      return yield* new Refused({ status: 401, code: "UNAUTHORIZED", message: "Pair this terminal first" });
    }
    if (heldPriceVersion !== undefined) {
      yield* dbQuery(() => setSyncedPriceVersion(tx, terminal, heldPriceVersion));
    }
    const synced = heldPriceVersion ?? locked.syncedPriceVersion;
    const results: SyncResult[] = [];
    for (const command of commands) {
      results.push(yield* sendOne(deps, tx, terminal, synced, command));
    }
    return results;
  });
