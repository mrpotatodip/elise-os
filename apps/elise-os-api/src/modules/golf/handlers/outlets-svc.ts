import { Effect } from "effect";
import {
  findOutlet,
  findStore,
  findTerminal,
  insertOutlet,
  listOutlets,
  listOutletTerminals,
  setTerminalOutlet,
} from "@repo/db";

import type { CreateOutletBody, Outlet, SetTerminalOutletBody, StoreOutlets, TerminalOutlet } from "@repo/contracts";
import type { StaffContext, Tx } from "@repo/db";

import { type DbError, dbQuery, NotFound, Refused } from "#/lib/effect-runner";
import type { WriteError } from "#/lib/write-query";

import { writeQuery } from "./golf-write-query";

const reachedStore = (tx: Tx, staff: StaffContext, storeId: string): Effect.Effect<void, DbError | NotFound> =>
  Effect.gen(function* () {
    const store = yield* dbQuery(() => findStore(tx, staff.tenantId, staff.storeIds, storeId));
    if (store === null) return yield* new NotFound();
  });

export const listStoreOutletsSvc = (
  tx: Tx,
  staff: StaffContext,
  storeId: string,
): Effect.Effect<StoreOutlets, DbError | NotFound> =>
  Effect.gen(function* () {
    yield* reachedStore(tx, staff, storeId);
    const outlets = yield* dbQuery(() => listOutlets(tx, staff.tenantId, storeId));
    const terminals = yield* dbQuery(() => listOutletTerminals(tx, staff.tenantId, storeId));
    return { outlets, terminals };
  });

export const createOutletSvc = (
  tx: Tx,
  staff: StaffContext,
  body: CreateOutletBody,
): Effect.Effect<Outlet, WriteError> =>
  Effect.gen(function* () {
    yield* reachedStore(tx, staff, body.storeId);
    yield* writeQuery(() => insertOutlet(tx, staff.tenantId, body));
    const outlet = yield* dbQuery(() => findOutlet(tx, staff.tenantId, body.id));
    if (outlet === null || outlet.storeId !== body.storeId || outlet.name !== body.name) {
      return yield* new Refused({ status: 409, code: "OUTLET_ID_TAKEN", message: "An outlet has this ID" });
    }
    return { id: outlet.id, name: outlet.name };
  });

// -----
// An outlet is a set of one store's terminals, so a terminal is in at most one
// (ADR 0034).
// -----
export const setTerminalOutletSvc = (
  tx: Tx,
  staff: StaffContext,
  terminalId: string,
  { outletId }: SetTerminalOutletBody,
): Effect.Effect<TerminalOutlet, WriteError> =>
  Effect.gen(function* () {
    const { tenantId } = staff;
    const terminal = yield* dbQuery(() => findTerminal(tx, tenantId, terminalId));
    if (terminal === null) return yield* new NotFound();
    yield* reachedStore(tx, staff, terminal.storeId);
    if (outletId !== null) {
      const outlet = yield* dbQuery(() => findOutlet(tx, tenantId, outletId));
      if (outlet === null) return yield* new NotFound();
      if (outlet.storeId !== terminal.storeId) {
        const message = "That outlet is at another store";
        return yield* new Refused({ status: 422, code: "OUTLET_OTHER_STORE", message });
      }
    }
    yield* writeQuery(() => setTerminalOutlet(tx, tenantId, terminalId, outletId));
    return { terminalId, outletId };
  });
