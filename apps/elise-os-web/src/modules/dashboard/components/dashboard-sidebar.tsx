import { Link } from "@tanstack/react-router";
import {
  BadgeDollarSign,
  CalendarDays,
  ChartColumn,
  ClipboardList,
  Clock,
  CreditCard,
  FileUp,
  Flag,
  LayoutDashboard,
  LogOut,
  MonitorSmartphone,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  Repeat,
  ShieldCheck,
  Tag,
  TriangleAlert,
  UserRound,
  Users,
  Utensils,
  type LucideIcon,
} from "lucide-react";
import type { ReactElement } from "react";

import { Button } from "#/components/ui/button";
import { Tooltip } from "#/components/ui/tooltip";
import { cn } from "#/lib/cn";

import type { DashboardScreen } from "../utils/dashboard-navigation.ts";

const ICONS = {
  catalogue: Package,
  "price-lists": BadgeDollarSign,
  import: FileUp,
  "tender-types": CreditCard,
  "daily-summary": ChartColumn,
  shifts: Clock,
  "refused-actions": TriangleAlert,
  customers: UserRound,
  staff: Users,
  roles: ShieldCheck,
  terminals: MonitorSmartphone,
  outlets: Utensils,
  caddies: Flag,
  "charge-types": Tag,
  "golf-report": ClipboardList,
  holidays: CalendarDays,
} satisfies Record<DashboardScreen["path"], LucideIcon>;

const GROUPS = ["Selling", "Trading", "People", "Store"] as const;

const ROW =
  "relative flex h-9 items-center gap-3 rounded-lg px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const ACTIVE = { className: "bg-accent text-foreground" };

export type DashboardSidebarProps = {
  readonly screens: readonly DashboardScreen[];
  readonly collapsed: boolean;
  readonly canToggle: boolean;
  readonly onToggle: () => void;
  readonly name: string;
  readonly tenant: string;
  readonly onSwitchTenant: (() => void) | null;
  readonly onSignOut: () => void;
};

export function DashboardSidebar({
  screens,
  collapsed,
  canToggle,
  onToggle,
  name,
  tenant,
  onSwitchTenant,
  onSignOut,
}: DashboardSidebarProps) {
  const row = cn(ROW, collapsed && "justify-center px-0");
  const action = cn("justify-start", row);
  const hinted = (label: string, item: ReactElement) =>
    collapsed ? (
      <Tooltip label={label} side="right">
        {item}
      </Tooltip>
    ) : (
      item
    );
  const item = (label: string, path: DashboardScreen["path"] | "", Icon: LucideIcon) =>
    hinted(
      label,
      <Link
        to={path === "" ? "/dashboard" : `/dashboard/${path}`}
        activeOptions={{ exact: path === "" }}
        activeProps={ACTIVE}
        aria-label={label}
        className={row}
      >
        <Icon className="size-[18px] shrink-0" />
        {collapsed ? null : label}
      </Link>,
    );

  return (
    <aside
      className={cn(
        "sticky top-0 flex h-svh flex-col gap-6 overflow-hidden border-r bg-sidebar pb-4 pt-6",
        collapsed ? "px-2.5" : "px-3",
      )}
    >
      <div className={cn("flex items-center", collapsed ? "flex-col gap-3" : "justify-between pl-2 pr-1")}>
        <span className="text-base font-semibold tracking-tight">{collapsed ? "E" : "Elise OS"}</span>
        {canToggle ? (
          <Tooltip label={`${collapsed ? "Expand" : "Collapse"} sidebar (Ctrl B)`} side="right">
            <Button
              variant="ghost"
              size="icon"
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              aria-expanded={!collapsed}
              onClick={onToggle}
            >
              {collapsed ? <PanelLeftOpen className="size-4" /> : <PanelLeftClose className="size-4" />}
            </Button>
          </Tooltip>
        ) : null}
      </div>

      <nav aria-label="Main" className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overflow-x-hidden p-0.5">
        <div className="grid gap-1">{item("Home", "", LayoutDashboard)}</div>
        {GROUPS.map((group) => {
          const own = screens.filter((screen) => screen.group === group);
          return own.length === 0 ? null : (
            <div key={group} className="grid gap-1 border-t pt-3">
              {collapsed ? null : <p className="px-3 text-xs text-muted-foreground">{group}</p>}
              {own.map((screen) => (
                <div key={screen.path} className="grid">
                  {item(screen.title, screen.path, ICONS[screen.path])}
                </div>
              ))}
            </div>
          );
        })}
      </nav>

      <div className="grid gap-1 border-t pt-3">
        {collapsed ? null : (
          <div className="min-w-0 px-3 pb-1">
            <p className="truncate text-sm font-medium">{name}</p>
            <p className="truncate text-xs text-muted-foreground">{tenant}</p>
          </div>
        )}
        {onSwitchTenant === null
          ? null
          : hinted(
              "Switch tenant",
              <Button
                variant="ghost"
                size="compact"
                aria-label="Switch tenant"
                className={action}
                onClick={onSwitchTenant}
              >
                <Repeat className="size-[18px] shrink-0" />
                {collapsed ? null : "Switch tenant"}
              </Button>,
            )}
        {hinted(
          "Sign out",
          <Button variant="ghost" size="compact" aria-label="Sign out" className={action} onClick={onSignOut}>
            <LogOut className="size-[18px] shrink-0" />
            {collapsed ? null : "Sign out"}
          </Button>,
        )}
      </div>
    </aside>
  );
}
