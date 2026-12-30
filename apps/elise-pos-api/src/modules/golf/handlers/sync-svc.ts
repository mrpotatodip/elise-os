import { Effect } from "effect";
import { isModuleOn } from "@repo/db";

import type { SyncCommand } from "@repo/contracts";
import type { StaffContext, TerminalRef, Tx } from "@repo/db";

import type { AppDeps } from "#/lib/app-deps";
import { dbQuery, Refused } from "#/lib/effect-runner";
import type { WriteError } from "#/lib/write-query";

import { setBagTagSvc } from "./bag-tag-svc";
import { openPassportSvc } from "./passport-svc";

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
      case "golf.open_passport":
        yield* openPassportSvc(deps, tx, terminal, staff, command.body);
        return [];
      case "golf.set_bag_tag":
        yield* setBagTagSvc(tx, terminal, command.orderId, command.body);
        return [];
    }
  });
