import { createFileRoute } from "@tanstack/react-router";

import { DashboardShift } from "#/modules/dashboard";

export const Route = createFileRoute("/dashboard/shifts/$shiftId")({
  component: RouteComponent,
});

function RouteComponent() {
  const { shiftId } = Route.useParams();
  return <DashboardShift shiftId={shiftId} />;
}
