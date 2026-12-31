import type { Effect } from "effect";
import type { ModuleSyncCommandSchema, QueuedCommand, SyncLineBody } from "@repo/contracts";
import type { ModuleManifest } from "@repo/core";
import type { StaffContext, TerminalRef, Tx } from "@repo/db";
import type { PaymentRefusal } from "@repo/pos";
import type { Hono } from "hono";

import type { AppDeps } from "#/lib/app-deps";
import type { DbError } from "#/lib/effect-runner";
import type { AddedLines, SplitLines } from "#/lib/line-events";
import type { WriteError } from "#/lib/write-query";
import type { AppEnv } from "#/types/app-env";

// -----
// The POS's own queued line, which a module's action may sell through, in the
// action's transaction. It answers the line's flags.
// -----
export type SellLine = (orderId: string, line: SyncLineBody) => Effect.Effect<string[], WriteError>;

export type ModuleActionContext = {
  readonly deps: AppDeps;
  readonly tx: Tx;
  readonly terminal: TerminalRef;
  readonly staff: StaffContext;
  readonly sell: SellLine;
};

// -----
// What a module connects to the API (ADR 0036). `apply` is given only the
// commands that match its own `schemas`.
// -----
export type ApiModule = {
  readonly manifest: ModuleManifest;
  // -----
  // A terminal route's path starts with `/<name>/` and is mounted under
  // `/terminal`. A dashboard route's path is mounted under `/<name>`.
  // -----
  readonly routes?: { readonly terminal?: Hono<AppEnv>; readonly dashboard?: Hono<AppEnv> };
  // -----
  // The POS tells these when order lines are added and when one is split
  // (ADR 0037), in the same transaction.
  // -----
  readonly lines?: {
    readonly added: (deps: AppDeps, tx: Tx, added: AddedLines) => Effect.Effect<void, DbError>;
    readonly split: (tx: Tx, terminal: TerminalRef, split: SplitLines) => Effect.Effect<void, DbError>;
  };
  // -----
  // The module's part of the terminal copy, under the module's name. Its Zod
  // shape is in the contracts' wiring file.
  // -----
  readonly copy?: (tx: Tx, terminal: TerminalRef) => Effect.Effect<object, DbError>;
  // -----
  // Why an order may not be paid, asked for direct payments and for payments
  // synced from a terminal (ADR 0024).
  // -----
  readonly paymentCheck?: (
    tx: Tx,
    terminal: TerminalRef,
    orderId: string,
  ) => Effect.Effect<PaymentRefusal | null, DbError>;
  readonly actions?: {
    readonly schemas: readonly ModuleSyncCommandSchema[];
    readonly apply: (context: ModuleActionContext, command: QueuedCommand) => Effect.Effect<string[], WriteError>;
  };
};
