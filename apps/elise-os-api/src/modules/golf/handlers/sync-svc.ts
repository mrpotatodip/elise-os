import { Effect } from "effect";
import { findCaddie, findLostKeySku } from "@repo/db";

import type { GolfSyncCommand, LostKeyLineBody, QueuedCommand } from "@repo/contracts";
import type { TerminalRef, Tx } from "@repo/db";

import type { ModuleActionContext, SellLine } from "#/lib/api-module";
import { dbQuery } from "#/lib/effect-runner";
import type { WriteError } from "#/lib/write-query";

import { dropBagSvc } from "./bag-drop-svc";
import { releaseBagSvc } from "./bag-release-svc";
import { setBagTagSvc } from "./bag-tag-svc";
import { lendLockerKeySvc, loseLockerKeySvc, returnLockerKeySvc } from "./locker-key-svc";
import { openPassportSvc, setCaddieSvc } from "./passport-svc";
import { extendRoundSvc, setCartSvc, setRatingSvc, setRoundSvc } from "./round-svc";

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
// The golf module's queued actions (ADR 0024).
// -----
const applyGolfCommandSvc = (
  { deps, tx, terminal, staff, sell }: ModuleActionContext,
  command: GolfSyncCommand,
): Effect.Effect<string[], WriteError> =>
  Effect.gen(function* () {
    switch (command.type) {
      case "golf.drop_bag":
        yield* dropBagSvc(deps, tx, terminal, staff, command.body);
        return [];
      case "golf.release_bag":
        yield* releaseBagSvc(deps, tx, terminal, staff, command.bagDropId, command.body);
        return [];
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
      case "golf.set_cart":
        yield* setCartSvc(tx, terminal, staff, command.orderId, command.body);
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

const isGolfCommand = (command: QueuedCommand): command is GolfSyncCommand => command.type.startsWith("golf.");

export const applyGolfActionSvc = (
  context: ModuleActionContext,
  command: QueuedCommand,
): Effect.Effect<string[], WriteError> =>
  isGolfCommand(command) ? applyGolfCommandSvc(context, command) : Effect.die(command.type);
