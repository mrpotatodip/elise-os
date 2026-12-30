import type { ModuleName } from "@repo/modules";

type Screen = {
  readonly path: string;
  readonly title: string;
  readonly group: "Selling" | "Trading" | "People" | "Store";
  readonly module?: ModuleName;
  readonly needs: readonly string[];
};

// -----
// Who reads each screen is `docs/design/dashboard.md` section 3. The API
// enforces it; hiding a screen only keeps a dead end out of the way. A screen
// with no `module` is the platform core's, and every tenant has it.
// -----
const SCREENS = [
  { path: "catalogue", title: "Catalogue", group: "Selling", module: "pos", needs: [] },
  { path: "price-lists", title: "Price lists", group: "Selling", module: "pos", needs: [] },
  { path: "import", title: "CSV import", group: "Selling", module: "pos", needs: ["catalogue.manage", "price.manage"] },
  { path: "tender-types", title: "Tender types", group: "Selling", module: "pos", needs: [] },
  { path: "charge-types", title: "Golf charges", group: "Selling", module: "golf", needs: ["catalogue.manage"] },
  { path: "daily-summary", title: "Daily summary", group: "Trading", module: "pos", needs: ["report.view"] },
  { path: "shifts", title: "Shifts", group: "Trading", module: "pos", needs: ["report.view"] },
  { path: "golf-report", title: "Golf report", group: "Trading", module: "golf", needs: ["report.view"] },
  { path: "refused-actions", title: "Refused actions", group: "Trading", module: "pos", needs: [] },
  { path: "customers", title: "Customers", group: "People", needs: [] },
  { path: "staff", title: "Staff", group: "People", needs: ["staff.manage"] },
  { path: "roles", title: "Permission roles", group: "People", needs: ["staff.manage"] },
  { path: "caddies", title: "Caddies", group: "People", module: "golf", needs: ["caddie.manage"] },
  { path: "terminals", title: "Terminals", group: "Store", needs: ["terminal.manage"] },
  { path: "outlets", title: "Outlets", group: "Store", module: "golf", needs: ["terminal.manage"] },
  { path: "holidays", title: "Holidays", group: "Store", needs: [] },
] as const satisfies readonly Screen[];

export type DashboardScreen = (typeof SCREENS)[number];

export const visibleScreens = (permissions: readonly string[], modules: readonly string[]): DashboardScreen[] =>
  SCREENS.filter(
    (screen) =>
      (!("module" in screen) || modules.includes(screen.module)) &&
      screen.needs.every((permission) => permissions.includes(permission)),
  );

export const screenAt = (pathname: string) => {
  const path = pathname.split("/")[2];
  return SCREENS.find((screen) => screen.path === path);
};

export const mayOpenScreen = (pathname: string, permissions: readonly string[], modules: readonly string[]) => {
  const path = pathname.split("/")[2];
  return !path || visibleScreens(permissions, modules).some((screen) => screen.path === path);
};
