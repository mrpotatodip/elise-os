import {
  type PosSyncCommand,
  type QueuedCommand,
  syncBodySchema,
  syncCommandSchema,
  terminalCopySchema,
  type TerminalCopy,
} from "@repo/contracts";
import { z } from "zod";

import type { TerminalModule, WebModules } from "#/lib/terminal-module";

import { queueEntrySchema } from "../schemas/terminal-queue.ts";

// -----
// The modules the register has, in list order: the server asks payment checks
// in the same order.
// -----
export const terminalModules = (modules: WebModules): readonly (readonly [string, TerminalModule])[] =>
  Object.entries(modules).flatMap(([name, { terminal }]) => (terminal === undefined ? [] : [[name, terminal]]));

// -----
// A module is off while its part of the terminal copy is null.
// -----
export const modulesOn = (modules: WebModules, copy: TerminalCopy) => {
  const parts = new Map(Object.entries(copy));
  return terminalModules(modules).filter(
    ([name, module]) => module.copy === undefined || (parts.get(name) ?? null) !== null,
  );
};

const POS_TYPES = {
  "shift.open": true,
  "shift.close": true,
  "customer.add": true,
  "order_group.create": true,
  "order.open": true,
  "order.add_line": true,
  "order.sell_bundle": true,
  "order.void": true,
  "order.void_line": true,
  "order.split_line": true,
  "order.move_line": true,
  "payment.record": true,
} satisfies Record<PosSyncCommand["type"], true>;

export const isPosCommand = (command: QueuedCommand): command is PosSyncCommand =>
  Object.hasOwn(POS_TYPES, command.type);

export const terminalSchemas = (modules: WebModules) => {
  const found = terminalModules(modules);
  const parts = Object.fromEntries(
    found.flatMap(([name, module]) => (module.copy === undefined ? [] : [[name, module.copy]])),
  );
  const command = syncCommandSchema(found.flatMap(([, module]) => module.commands ?? []));
  // -----
  // The real set's parts are the ones `TerminalCopy` names, and every set the
  // app is built with holds the real modules. A set with more adds keys to it.
  // -----
  const copy = terminalCopySchema(parts).pipe(z.custom<TerminalCopy>(() => true));
  return { copy, command, syncBody: syncBodySchema(command), queueEntry: queueEntrySchema(command) };
};
