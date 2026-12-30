import type { CorePermission, ModuleManifest } from "@repo/core";
import { grantablePermissions, MODULES } from "@repo/modules";

const CORE_LABELS = {
  "customer.manage": "Manage customers",
  "party.view_ids": "See ID numbers",
  "staff.manage": "Manage staff and permission roles",
  "store.manage": "Manage store settings",
  "terminal.manage": "Manage terminals",
} satisfies Record<CorePermission, string>;

export const permissionLabel = (permission: string, registry: readonly ModuleManifest[] = MODULES) => {
  const labels = new Map([CORE_LABELS, ...registry.map((module) => module.labels)].flatMap(Object.entries));
  return labels.get(permission) ?? permission;
};

export const offeredPermissions = (
  modules: readonly string[],
  registry: readonly ModuleManifest[] = MODULES,
): readonly string[] => grantablePermissions(modules, registry);
