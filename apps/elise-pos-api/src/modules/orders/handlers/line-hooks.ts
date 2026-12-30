import { Effect } from "effect";

import type { TerminalRef, Tx } from "@repo/db";

import type { DbError } from "#/lib/effect-runner";
import { joinRoundLinesSvc, splitRoundLineSvc } from "#/modules/golf/handlers/round-lines-svc";

type ModuleLineHooks = {
  readonly added: (
    tx: Tx,
    terminal: TerminalRef,
    orderId: string,
    lineIds: readonly string[],
  ) => Effect.Effect<void, DbError>;
  readonly split: (tx: Tx, terminal: TerminalRef, fromLineId: string, toLineId: string) => Effect.Effect<void, DbError>;
};

// -----
// The POS's line extension point (ADR 0037): each module that keeps records
// about order lines adds its hooks here. `orderId` is the order the lines were
// asked for on, which a linked order may have taken them from.
// -----
const HOOKS: readonly ModuleLineHooks[] = [{ added: joinRoundLinesSvc, split: splitRoundLineSvc }];

export const linesAddedSvc = (
  tx: Tx,
  terminal: TerminalRef,
  orderId: string,
  lineIds: readonly string[],
): Effect.Effect<void, DbError> =>
  Effect.forEach(HOOKS, (hooks) => hooks.added(tx, terminal, orderId, lineIds), { discard: true });

export const lineSplitSvc = (
  tx: Tx,
  terminal: TerminalRef,
  fromLineId: string,
  toLineId: string,
): Effect.Effect<void, DbError> =>
  Effect.forEach(HOOKS, (hooks) => hooks.split(tx, terminal, fromLineId, toLineId), { discard: true });
