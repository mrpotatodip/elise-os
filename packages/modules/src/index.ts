import { CORE_PERMISSIONS, type ModuleManifest } from "@repo/core";
import { GOLF_MANIFEST } from "@repo/golf";
import { POS_MANIFEST } from "@repo/pos";

// -----
// Every module (ADR 0036). Shared code reads this list and names no module.
// A new module also needs a migration for `tenant_modules`.
// -----
export const MODULES = [POS_MANIFEST, GOLF_MANIFEST] as const;

export type ModuleName = (typeof MODULES)[number]["name"];
export type ModulePermission = (typeof MODULES)[number]["permissions"][number];

// -----
// Typed as non-empty, which the database column and the tenant command ask for.
// -----
export const MODULE_NAMES: readonly [ModuleName, ...ModuleName[]] = [
  MODULES[0].name,
  ...MODULES.slice(1).map((module) => module.name),
];

// -----
// The permissions that mean something to a tenant with these modules on.
// -----
export const grantablePermissions = (
  on: readonly string[],
  modules: readonly ModuleManifest[] = MODULES,
): readonly string[] => [
  ...CORE_PERMISSIONS,
  ...modules.filter((module) => on.includes(module.name)).flatMap((module) => module.permissions),
];
