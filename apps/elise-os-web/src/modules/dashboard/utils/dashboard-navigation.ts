import {
  BadgeDollarSign,
  Blocks,
  CalendarDays,
  ChartColumn,
  CircleHelp,
  Clock,
  CreditCard,
  FileUp,
  MonitorSmartphone,
  Package,
  ShieldCheck,
  ShoppingCart,
  TriangleAlert,
  UserRound,
  Users,
  type LucideIcon,
} from "lucide-react";

import type { DashboardModule, DashboardPath, DashboardScreen } from "#/lib/dashboard-module";

type OwnScreen = DashboardScreen & {
  readonly path: DashboardPath;
  readonly group: "POS" | "People" | "Store" | "Platform" | "Help";
  readonly module?: "pos";
};

// -----
// What a screen for superusers needs. It is no permission of a role: the frame
// adds it for a superuser (ADR 0038).
// -----
export const SUPERUSER = "platform.superuser";

// -----
// Who reads each screen is `docs/design/dashboard.md` section 3. The API
// enforces it; hiding a screen only keeps a dead end out of the way. These are
// the platform core's and the POS's; a screen with no `module` is the core's,
// and every tenant has it. A module above the POS brings its own.
// -----
const SCREENS: readonly OwnScreen[] = [
  { path: "catalogue", title: "Catalogue", group: "POS", module: "pos", needs: [], icon: Package },
  { path: "price-lists", title: "Price lists", group: "POS", module: "pos", needs: [], icon: BadgeDollarSign },
  {
    path: "import",
    title: "CSV import",
    group: "POS",
    module: "pos",
    needs: ["catalogue.manage", "price.manage"],
    icon: FileUp,
  },
  { path: "tender-types", title: "Tender types", group: "POS", module: "pos", needs: [], icon: CreditCard },
  {
    path: "daily-summary",
    title: "Daily summary",
    group: "POS",
    module: "pos",
    needs: ["report.view"],
    icon: ChartColumn,
  },
  { path: "shifts", title: "Shifts", group: "POS", module: "pos", needs: ["report.view"], icon: Clock },
  { path: "refused-actions", title: "Refused actions", group: "POS", module: "pos", needs: [], icon: TriangleAlert },
  { path: "customers", title: "Customers", group: "People", needs: [], icon: UserRound },
  { path: "staff", title: "Staff", group: "People", needs: ["staff.manage"], icon: Users },
  { path: "roles", title: "Permission roles", group: "People", needs: ["staff.manage"], icon: ShieldCheck },
  { path: "terminals", title: "Terminals", group: "Store", needs: ["terminal.manage"], icon: MonitorSmartphone },
  { path: "holidays", title: "Holidays", group: "Store", needs: [], icon: CalendarDays },
  { path: "modules", title: "Modules", group: "Platform", needs: [SUPERUSER], icon: Blocks },
  { path: "help", title: "Help", group: "Help", needs: [], icon: CircleHelp },
];

const CORE_GROUPS = ["People", "Store", "Platform", "Help"] as const;

export type DashboardModules = Readonly<Record<string, { readonly dashboard?: DashboardModule }>>;

export type DashboardGroup = {
  readonly title: string;
  readonly section: string;
  readonly icon?: LucideIcon | undefined;
  readonly screens: readonly DashboardScreen[];
};

const moduleGroups = (wired: DashboardModules) =>
  Object.entries(wired).flatMap(([name, { dashboard }]) => (dashboard === undefined ? [] : [{ name, ...dashboard }]));

const mayOpen = (screen: DashboardScreen, permissions: readonly string[]) =>
  screen.needs.every((permission) => permissions.includes(permission));

// -----
// The core's groups under the Core section, then the Plugins section: the POS,
// then one group for each module that is on. A group with nothing to open is
// left out.
// -----
export const dashboardMenu = (
  permissions: readonly string[],
  modules: readonly string[],
  wired: DashboardModules,
): readonly DashboardGroup[] => {
  const screensOf = (title: OwnScreen["group"]) =>
    SCREENS.filter(
      (screen) =>
        screen.group === title &&
        (screen.module === undefined || modules.includes(screen.module)) &&
        mayOpen(screen, permissions),
    );
  const core = CORE_GROUPS.map((title) => ({ title, section: "Core", screens: screensOf(title) }));
  const pos = { title: "POS", section: "Plugins", icon: ShoppingCart, screens: screensOf("POS") };
  const added = moduleGroups(wired)
    .filter((group) => modules.includes(group.name))
    .map(({ title, icon, screens }) => ({
      title,
      icon,
      section: "Plugins",
      screens: screens.filter((screen) => mayOpen(screen, permissions)),
    }));
  return [...core, pos, ...added].filter((group) => group.screens.length > 0);
};

export const screenAt = (pathname: string, wired: DashboardModules) => {
  const path = pathname.split("/")[2];
  return [...SCREENS, ...moduleGroups(wired).flatMap((group) => group.screens)].find((screen) => screen.path === path);
};

export const mayOpenScreen = (
  pathname: string,
  permissions: readonly string[],
  modules: readonly string[],
  wired: DashboardModules,
) => {
  const path = pathname.split("/")[2];
  return (
    !path ||
    dashboardMenu(permissions, modules, wired).some((group) => group.screens.some((screen) => screen.path === path))
  );
};

const SUBPAGES = new Map([
  ["catalogue/setup", "Categories and tax classes"],
  ["catalogue/modifiers", "Modifiers"],
  ["price-lists/channels", "Channels"],
  ["price-lists/check", "Price check"],
  ["customers/groups", "Customer groups"],
]);

export const pageTitle = (pathname: string, wired: DashboardModules) => {
  const title = SUBPAGES.get(pathname.split("/").slice(2, 4).join("/")) ?? screenAt(pathname, wired)?.title ?? "Home";
  return `${title} · Elise OS`;
};
