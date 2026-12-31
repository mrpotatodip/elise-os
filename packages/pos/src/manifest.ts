import type { ModuleManifest } from "@repo/core";

import { POS_PERMISSIONS, type PosPermission } from "./permissions.ts";

export const POS_MANIFEST = {
  name: "pos",
  needs: [],
  permissions: POS_PERMISSIONS,
  labels: {
    "catalogue.manage": "Manage the catalogue",
    "price.manage": "Manage prices",
    "price.open": "Enter a price at the register",
    "tender.manage": "Manage tender types",
    "report.view": "See money and sales figures",
  },
} as const satisfies ModuleManifest<"pos", PosPermission>;
