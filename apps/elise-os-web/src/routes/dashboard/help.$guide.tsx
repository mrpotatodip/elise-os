import { createFileRoute } from "@tanstack/react-router";

import { DashboardGuidePage } from "#/modules/dashboard";

export const Route = createFileRoute("/dashboard/help/$guide")({
  component: RouteComponent,
});

function RouteComponent() {
  const { guide } = Route.useParams();
  return <DashboardGuidePage slug={guide} />;
}
