import { Effect } from "effect";
import { coversStores } from "@repo/core";
import {
  findStore,
  findTerminal,
  insertTerminal,
  listStaffNames,
  listTerminals,
  resetStoreStaffPins,
  setTerminalRevoked,
} from "@repo/db";

import type { CreatedTerminal, CreateTerminalBody, RevokedTerminal, TerminalListItem } from "@repo/contracts";
import type { StaffContext, Tx } from "@repo/db";

import type { AppDeps } from "#/lib/app-deps";
import { type DbError, dbQuery, NotFound, Refused } from "#/lib/effect-runner";
import { hashSecretToken, newPairingCode } from "#/lib/secret-token";

const PAIRING_LIFETIME_MS = 24 * 60 * 60 * 1000;

export const listTerminalsSvc = (
  tx: Tx,
  manager: StaffContext,
  storeId: string,
): Effect.Effect<TerminalListItem[], DbError | NotFound> =>
  Effect.gen(function* () {
    const store = yield* dbQuery(() => findStore(tx, manager.tenantId, manager.storeIds, storeId));
    if (store === null) return yield* new NotFound();
    const terminals = yield* dbQuery(() => listTerminals(tx, manager.tenantId, store.id));
    return terminals.map(({ id, code, paired, pairingExpiresAt, revoked }) => {
      const status = revoked ? "revoked" : paired ? "paired" : "unpaired";
      return { id, code, status, pairingExpiresAt: pairingExpiresAt?.toISOString() ?? null };
    });
  });

export const revokeTerminalSvc = (
  deps: AppDeps,
  tx: Tx,
  manager: StaffContext,
  terminalId: string,
): Effect.Effect<RevokedTerminal, DbError | NotFound | Refused> =>
  Effect.gen(function* () {
    const terminal = yield* dbQuery(() => findTerminal(tx, manager.tenantId, terminalId));
    if (terminal === null || !coversStores(manager.storeIds, [terminal.storeId])) return yield* new NotFound();
    if (terminal.revokedAt !== null) {
      const message = "This terminal is already revoked";
      return yield* new Refused({ status: 409, code: "TERMINAL_REVOKED", message });
    }
    const at = new Date(deps.now());
    yield* dbQuery(() => setTerminalRevoked(tx, manager.tenantId, terminalId, at));
    const { storeId, code, paired } = terminal;
    const pinResetStaffIds = paired ? yield* dbQuery(() => resetStoreStaffPins(tx, manager.tenantId, storeId)) : [];
    const pinResetStaff = yield* dbQuery(() => listStaffNames(tx, manager.tenantId, pinResetStaffIds));
    const revokedAt = at.toISOString();
    return { id: terminalId, storeId, code, status: "revoked", revokedAt, pinResetStaffIds, pinResetStaff };
  });

export const createTerminalSvc = (
  deps: AppDeps,
  tx: Tx,
  manager: StaffContext,
  { storeId, code }: CreateTerminalBody,
): Effect.Effect<CreatedTerminal, DbError | NotFound | Refused> =>
  Effect.gen(function* () {
    const store = yield* dbQuery(() => findStore(tx, manager.tenantId, manager.storeIds, storeId));
    if (store === null) return yield* new NotFound();
    const id = deps.newId<"Terminal">();
    const pairingCode = newPairingCode();
    const pairingCodeHash = yield* Effect.promise(() => hashSecretToken(pairingCode));
    const pairingExpiresAt = new Date(deps.now() + PAIRING_LIFETIME_MS);
    const terminal = { id, storeId, code, pairingCodeHash, pairingExpiresAt };
    const added = yield* dbQuery(() => insertTerminal(tx, manager.tenantId, terminal));
    if (!added) {
      return yield* new Refused({ status: 409, code: "CODE_TAKEN", message: "Another terminal has this code" });
    }
    return { id, storeId, code, pairingCode, pairingExpiresAt: pairingExpiresAt.toISOString() };
  });
