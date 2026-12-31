import { GOLF_MANIFEST } from "@repo/golf";
import { POS_MANIFEST } from "@repo/pos";

import type { Id, ModuleManifest } from "@repo/core";
import type { ModuleName } from "@repo/modules";

import type { Tx } from "./database.ts";
import { insertPosSetup, type PosSetup } from "./price-lists.ts";

export type ModuleSetupInput = { readonly pos: PosSetup };

export type DbModule<Name extends string = string> = {
  readonly manifest: ModuleManifest<Name>;
  readonly setup: (tx: Tx, tenantId: Id<"Tenant">, input: ModuleSetupInput) => Promise<void>;
};

export type DbModules = Readonly<Record<string, DbModule>>;

// -----
// Where each module connects to the database package (ADR 0036). Setups run in
// the order listed here, so a module comes after the ones it needs.
// -----
export const DB_MODULES = {
  pos: { manifest: POS_MANIFEST, setup: (tx, tenantId, { pos }) => insertPosSetup(tx, tenantId, pos) },
  golf: { manifest: GOLF_MANIFEST, setup: () => Promise.resolve() },
} satisfies { readonly [Name in ModuleName]: DbModule<Name> };
