import { Effect } from "effect";

import type { TerminalRef, Tx } from "@repo/db";

import type { AppDeps } from "#/lib/app-deps";
import type { DbError } from "#/lib/effect-runner";
import type { AddedLines, SplitLines } from "#/lib/line-events";
import { modulesOn } from "#/lib/require-module";

// -----
// The POS's line extension point (ADR 0037): each module that keeps records
// about order lines connects its hooks in the API's wiring file. A tenant with
// the module off keeps none.
// -----
const hooksOn = (deps: AppDeps, tx: Tx, { tenantId }: TerminalRef) =>
  Effect.map(modulesOn(deps.modules, tx, tenantId), (on) => on.flatMap(({ lines }) => lines ?? []));

export const recordAddedLinesSvc = (deps: AppDeps, tx: Tx, added: AddedLines): Effect.Effect<void, DbError> =>
  Effect.gen(function* () {
    for (const hooks of yield* hooksOn(deps, tx, added.terminal)) yield* hooks.added(deps, tx, added);
  });

export const recordSplitLineSvc = (deps: AppDeps, tx: Tx, split: SplitLines): Effect.Effect<void, DbError> =>
  Effect.gen(function* () {
    for (const hooks of yield* hooksOn(deps, tx, split.terminal)) yield* hooks.split(tx, split);
  });
