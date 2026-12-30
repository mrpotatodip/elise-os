import { Effect } from "effect";
import { findCaddie, isModuleOn } from "@repo/db";

import type { SyncCommand } from "@repo/contracts";
import type { StaffContext, TerminalRef, Tx } from "@repo/db";

import type { AppDeps } from "#/lib/app-deps";
import { dbQuery, Refused } from "#/lib/effect-runner";
import type { WriteError } from "#/lib/write-query";

import { setBagTagSvc } from "./bag-tag-svc";
import { openPassportSvc, setCaddieSvc } from "./passport-svc";
import { setRatingSvc, setRoundSvc } from "./round-svc";

export type GolfCommand = Extract<SyncCommand, { type: `golf.${string}` }>;

export const isGolfCommand = (command: SyncCommand): command is GolfCommand => command.type.startsWith("golf.");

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
      case "golf.set_round":
        yield* setRoundSvc(tx, terminal, staff, command.orderId, command.body);
        return [];
      case "golf.set_rating":
        yield* setRatingSvc(tx, terminal, staff, command.orderId, command.body);
        return [];
    }
  });
