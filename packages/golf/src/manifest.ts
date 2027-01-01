import type { ModuleManifest } from "@repo/core";

import { GOLF_PERMISSIONS, type GolfPermission } from "./permissions.ts";

export const GOLF_MANIFEST = {
  name: "golf",
  needs: ["pos"],
  permissions: GOLF_PERMISSIONS,
  labels: {
    "caddie.manage": "Manage caddies",
    "membership.manage": "Manage members",
    "round.mark": "Mark rounds and rate caddies",
  },
} as const satisfies ModuleManifest<"golf", GolfPermission>;
