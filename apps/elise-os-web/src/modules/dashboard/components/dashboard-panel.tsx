import type { ReactNode } from "react";

import { buttonVariants } from "#/components/ui/button";
import { Card } from "#/components/ui/card";
import { cn } from "#/lib/cn";

export const DASHBOARD_PANEL_LINK = cn(buttonVariants({ variant: "secondary", size: "compact" }));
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
        <div className="flex items-center justify-between gap-3 border-b px-5 py-3">
          <h2 className="text-sm font-semibold">{title}</h2>
          {link}
        </div>
        {children}
      </Card>
    </section>
  );
}
