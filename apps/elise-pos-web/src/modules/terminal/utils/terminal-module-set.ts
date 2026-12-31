import {
  type PosSyncCommand,
  type QueuedCommand,
  syncBodySchema,
  syncCommandSchema,
  terminalCopySchema,
  type TerminalCopy,
} from "@repo/contracts";
import { z } from "zod";

import type { TerminalModule, TillOrder, WebModules } from "#/modules/shared";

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
  return terminalModules(modules).filter(([name]) => (parts.get(name) ?? null) !== null);
};

// -----
// What the register calls things on the order: the first module's words that
// claim it.
// -----
export const orderWordsOf = (on: ReturnType<typeof modulesOn>, order: TillOrder) =>
  on.map(([, module]) => module.orderWords?.(order) ?? null).find((words) => words !== null) ?? null;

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
  const parts = Object.fromEntries(found.map(([name, module]) => [name, module.copy]));
  const command = syncCommandSchema(found.flatMap(([, module]) => module.commands ?? []));
  // -----
  // The real set's parts are the ones `TerminalCopy` names, and every set the
  // app is built with holds the real modules. A set with more adds keys to it.
  // -----
  const copy = terminalCopySchema(parts).pipe(z.custom<TerminalCopy>(() => true));
  return { copy, command, syncBody: syncBodySchema(command), queueEntry: queueEntrySchema(command) };
};
