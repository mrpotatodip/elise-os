import { Link } from "@tanstack/react-router";

import { Card } from "#/components/ui/card";

import { useDashboardMe } from "../hooks/use-dashboard.ts";
import { DASHBOARD_GUIDE_AUDIENCES, dashboardGuides } from "../utils/dashboard-guides.ts";
import { DashboardEmpty } from "./dashboard-empty.tsx";
import { DashboardPageHeader } from "./dashboard-page-header.tsx";
import { DASHBOARD_PANEL_ROW } from "./dashboard-panel.tsx";

export function DashboardHelp() {
  const guides = dashboardGuides(useDashboardMe().data?.modules ?? []);
  return (
    <>
      <DashboardPageHeader title="Help" description="Short guides, one for each task." />
      {guides.length === 0 ? (
        <Card>
          <DashboardEmpty title="No guides yet." hint="No guide covers the modules that are on." />
        </Card>
      ) : null}
      {DASHBOARD_GUIDE_AUDIENCES.map(({ audience, title }) => {
        const listed = guides.filter((guide) => guide.audience === audience);
        if (listed.length === 0) return null;
        return (
          <section key={audience} aria-label={title} className="grid gap-3">
            <h2 className="text-lg font-semibold">{title}</h2>
            <Card>
              <ul className="divide-y overflow-hidden">
                {listed.map((guide) => (
                  <li key={guide.slug}>
                    <Link to="/dashboard/help/$guide" params={{ guide: guide.slug }} className={DASHBOARD_PANEL_ROW}>
                      {guide.title}
                    </Link>
                  </li>
                ))}
              </ul>
            </Card>
          </section>
        );
      })}
    </>
  );
}
