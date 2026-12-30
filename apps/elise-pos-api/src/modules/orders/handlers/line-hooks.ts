import { Effect } from "effect";

import type { TerminalRef, Tx } from "@repo/db";

import type { AppDeps } from "#/lib/app-deps";
import type { DbError } from "#/lib/effect-runner";
import type { AddedLines, SplitLines } from "#/lib/line-events";
import { joinRoundLinesSvc, splitRoundLineSvc } from "#/modules/golf/handlers";

type ModuleLineHooks = {
  readonly added: (deps: AppDeps, tx: Tx, added: AddedLines) => Effect.Effect<void, DbError>;
  readonly split: (tx: Tx, terminal: TerminalRef, split: SplitLines) => Effect.Effect<void, DbError>;
};

// -----
// The POS's line extension point (ADR 0037): each module that keeps records
// about order lines adds its hooks here.
// -----
const hooks = (): readonly ModuleLineHooks[] => [{ added: joinRoundLinesSvc, split: splitRoundLineSvc }];

export const recordAddedLinesSvc = (deps: AppDeps, tx: Tx, added: AddedLines): Effect.Effect<void, DbError> =>
  Effect.forEach(hooks(), (module) => module.added(deps, tx, added), { discard: true });

export const recordSplitLineSvc = (tx: Tx, terminal: TerminalRef, split: SplitLines): Effect.Effect<void, DbError> =>
  Effect.forEach(hooks(), (module) => module.split(tx, terminal, split), { discard: true });
