import { Link, type LinkProps } from "@tanstack/react-router";
import { ChevronRight } from "lucide-react";

export type DashboardBreadcrumbProps = {
  readonly parent: string;
  readonly to: NonNullable<LinkProps["to"]>;
  readonly date?: string;
  readonly current: string;
};

export function DashboardBreadcrumb({ parent, to, date, current }: DashboardBreadcrumbProps) {
  return (
    <nav
      aria-label="Breadcrumb"
      className="-mb-2 flex items-center gap-1.5 text-sm text-muted-foreground lg:-mb-4 print:hidden"
    >
      <Link
        to={to}
        search={date === undefined ? {} : { date }}
        className="shrink-0 font-medium underline-offset-4 hover:text-foreground hover:underline"
      >
        {parent}
      </Link>
      <ChevronRight aria-hidden className="size-3.5" />
      <span aria-current="page" className="text-foreground">
        {current}
      </span>
    </nav>
  );
}
