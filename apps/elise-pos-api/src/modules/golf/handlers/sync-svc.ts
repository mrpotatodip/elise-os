import { Effect } from "effect";
import { findCaddie, findLostKeySku, isModuleOn } from "@repo/db";

import type { LostKeyLineBody, SyncCommand } from "@repo/contracts";
import type { StaffContext, TerminalRef, Tx } from "@repo/db";

import type { AppDeps } from "#/lib/app-deps";
import { dbQuery, Refused } from "#/lib/effect-runner";
import type { WriteError } from "#/lib/write-query";

import { setBagTagSvc } from "./bag-tag-svc";
import { lendLockerKeySvc, loseLockerKeySvc, returnLockerKeySvc } from "./locker-key-svc";
import { openPassportSvc, setCaddieSvc } from "./passport-svc";
import { extendRoundSvc, setRatingSvc, setRoundSvc } from "./round-svc";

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
      // -----
      // A caddie ended since the terminal's last copy is left off, so the passport
      // and the lines queued after it are kept (ADR 0032).
      // -----
      case "golf.open_passport": {
        const { caddieId } = command.body;
        const caddie = caddieId === null ? null : yield* dbQuery(() => findCaddie(tx, terminal.tenantId, caddieId));
        const ended = caddie?.status === "ended";
        const body = ended ? { ...command.body, caddieId: null } : command.body;
        yield* openPassportSvc(deps, tx, terminal, staff, body);
        return ended ? ["CADDIE_NOT_ACTIVE"] : [];
      }
      case "golf.set_caddie":
        yield* setCaddieSvc(tx, terminal, command.orderId, command.body.caddieId);
        return [];
      case "golf.set_bag_tag":
        yield* setBagTagSvc(tx, terminal, command.orderId, command.body);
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
      case "golf.set_round":
        yield* setRoundSvc(deps, tx, { terminal, staff, orderId: command.orderId, body: command.body });
        return [];
      case "golf.set_rating":
        yield* setRatingSvc(tx, terminal, staff, command.orderId, command.body);
        return [];
      case "golf.extend_round":
        yield* extendRoundSvc(tx, terminal, command.orderId, command.body);
        return [];
    }
  });
