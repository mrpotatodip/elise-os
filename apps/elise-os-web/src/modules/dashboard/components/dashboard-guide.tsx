import { Button } from "#/components/ui/button";

import { useDashboardMe } from "../hooks/use-dashboard.ts";
import { dashboardGuides } from "../utils/dashboard-guides.ts";
import { DashboardBreadcrumb } from "./dashboard-breadcrumb.tsx";
import { DashboardGuideSheet } from "./dashboard-guide-sheet.tsx";
import { DashboardPageHeader } from "./dashboard-page-header.tsx";

export type DashboardGuidePageProps = { readonly slug: string };

export function DashboardGuidePage({ slug }: DashboardGuidePageProps) {
  const me = useDashboardMe();
  if (!me.data) return null;
  const guide = dashboardGuides(me.data.modules ?? []).find((each) => each.slug === slug);
  if (guide === undefined) return <DashboardPageHeader title="Page not found" />;
  return (
    <>
      <DashboardBreadcrumb parent="Help" to="/dashboard/help" current={guide.title} />
      <DashboardPageHeader title={guide.title}>
        {guide.audience === "cashiers" ? (
          <Button variant="outline" className="print:hidden" onClick={() => window.print()}>
            Print
          </Button>
        ) : undefined}
      </DashboardPageHeader>
      <DashboardGuideSheet guide={guide} />
    </>
  );
}
