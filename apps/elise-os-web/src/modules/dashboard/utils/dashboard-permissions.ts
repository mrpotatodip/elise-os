import { CORE_PERMISSIONS } from "@repo/core";
import { GOLF_PERMISSIONS } from "@repo/golf";
import { POS_PERMISSIONS } from "@repo/pos";

const LABELS = new Map(
  Object.entries({
    "customer.manage": "Manage customers",
    "party.view_ids": "See ID numbers",
    "staff.manage": "Manage staff and permission roles",
    "store.manage": "Manage store settings",
    "terminal.manage": "Manage terminals",
    "catalogue.manage": "Manage the catalogue",
    "price.manage": "Manage prices",
    "price.open": "Enter a price at the register",
    "tender.manage": "Manage tender types",
    "report.view": "See money and sales figures",
    "caddie.manage": "Manage caddies",
    "round.mark": "Mark rounds and rate caddies",
  }),
);

export const permissionLabel = (permission: string) => LABELS.get(permission) ?? permission;

export const offeredPermissions = (modules: readonly string[]): readonly string[] => [
  ...CORE_PERMISSIONS,
  ...(modules.includes("pos") ? POS_PERMISSIONS : []),
  ...(modules.includes("golf") ? GOLF_PERMISSIONS : []),
];
