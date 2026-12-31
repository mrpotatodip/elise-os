import type { LucideIcon } from "lucide-react";

import type { FileRouteTypes } from "#/routeTree.gen";

// -----
// The routes under `/dashboard`. A shipped screen's `path` is checked against
// them.
// -----
export type DashboardPath = FileRouteTypes["to"] extends infer To
  ? To extends `/dashboard/${infer Path}`
    ? Path
    : never
  : never;

// -----
// A screen of the dashboard. `path` is its route under `/dashboard`, and it is
// opened with every permission in `needs`.
// -----
export type DashboardScreen = {
  readonly path: string;
  readonly title: string;
  readonly needs: readonly string[];
  readonly icon: LucideIcon;
};

// -----
// What a module above the POS connects to the dashboard (ADR 0036): its own
// menu group, with the screens in it.
// -----
export type DashboardModule = {
  readonly title: string;
  readonly icon?: LucideIcon;
  readonly screens: readonly DashboardScreen[];
};
