import { Effect } from "effect";
import { findLostKeySku, isModuleOn } from "@repo/db";

import type { LostKeyLineBody, SyncCommand } from "@repo/contracts";
import type { StaffContext, TerminalRef, Tx } from "@repo/db";

import type { AppDeps } from "#/lib/app-deps";
import { dbQuery, Refused } from "#/lib/effect-runner";
import type { WriteError } from "#/lib/write-query";

import { lendLockerKeySvc, loseLockerKeySvc, returnLockerKeySvc } from "./locker-key-svc";
import { openPassportSvc } from "./passport-svc";

export type GolfCommand = Extract<SyncCommand, { type: `golf.${string}` }>;

export const isGolfCommand = (command: SyncCommand): command is GolfCommand => command.type.startsWith("golf.");

// -----
// The POS's own queued line, which a golf action may sell through.
// -----
export type SellLine = (
  orderId: string,
  line: LostKeyLineBody & { readonly quantity: number; readonly modifiers: [] },
) => Effect.Effect<string[], WriteError>;

// -----
// The server takes the SKU the device sold, and flags one that is no longer the
// lost-key SKU, as for any queued sale (ADR 0019).
// -----
const sellLostKey = (tx: Tx, terminal: TerminalRef, orderId: string, body: LostKeyLineBody, sell: SellLine) =>
  Effect.gen(function* () {
    const flags = yield* sell(orderId, { ...body, quantity: 1, modifiers: [] });
    const skuId = yield* dbQuery(() => findLostKeySku(tx, terminal.tenantId));
    return skuId === body.skuId ? flags : [...flags, "LOST_KEY_SKU_CHANGED"];
  });

// -----
// The golf module's queued actions (ADR 0024). The sync route only needs the
// POS, so the golf module is checked here.
// -----
export const applyGolfCommandSvc = (
  deps: AppDeps,
  tx: Tx,
  terminal: TerminalRef,
  staff: StaffContext,
  command: GolfCommand,
  sell: SellLine,
): Effect.Effect<string[], WriteError> =>
  Effect.gen(function* () {
    if (!(yield* dbQuery(() => isModuleOn(tx, terminal.tenantId, "golf")))) {
      const message = "This module is off for the tenant";
      return yield* new Refused({ status: 403, code: "MODULE_OFF", message });
    }
    switch (command.type) {
      case "golf.open_passport":
        yield* openPassportSvc(deps, tx, terminal, staff, command.body);
        return [];
      case "golf.lend_locker_key":
        yield* lendLockerKeySvc(deps, tx, terminal, staff, command.orderId, command.body);
        return [];
      case "golf.return_locker_key":
        yield* returnLockerKeySvc(deps, tx, terminal, staff, command.orderId, command.loanId);
        return [];
      case "golf.lose_locker_key": {
        const { orderId, loanId, body } = command;
        const charge = sellLostKey(tx, terminal, orderId, body, sell);
        return yield* loseLockerKeySvc(deps, tx, terminal, staff, orderId, loanId, charge);
      }
    }
  });
