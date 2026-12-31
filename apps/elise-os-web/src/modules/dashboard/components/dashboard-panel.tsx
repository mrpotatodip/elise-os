import type { ReactNode } from "react";

import { buttonVariants } from "#/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "#/components/ui/card";
import { cn } from "#/lib/cn";

export const DASHBOARD_PANEL_LINK = cn(buttonVariants({ variant: "outline" }));
export const DASHBOARD_PANEL_ROW =
  "flex items-center justify-between gap-4 px-5 py-3 hover:bg-accent focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring";

export type DashboardPanelProps = {
  readonly title: string;
  readonly link: ReactNode;
  readonly className?: string;
  readonly children: ReactNode;
};

// -----
// A titled card of the home screen.
// -----
export function DashboardPanel({ title, link, className, children }: DashboardPanelProps) {
  return (
    <section aria-label={title} className={className}>
      <Card>
        <CardHeader className="flex-row items-center justify-between gap-3">
          <CardTitle>{title}</CardTitle>
          {link}
        </CardHeader>
        <CardContent className="overflow-hidden p-0">{children}</CardContent>
      </Card>
    </section>
  );
}
