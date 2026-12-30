import { createFileRoute } from "@tanstack/react-router";

import { DashboardCustomerDetail } from "#/modules/dashboard";

export const Route = createFileRoute("/dashboard/customers/$partyId")({
  component: RouteComponent,
});

function RouteComponent() {
  const { partyId } = Route.useParams();
  return <DashboardCustomerDetail key={partyId} partyId={partyId} />;
}
