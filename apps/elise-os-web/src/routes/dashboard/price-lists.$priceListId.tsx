import { createFileRoute } from "@tanstack/react-router";

import { DashboardPriceListDetail } from "#/modules/dashboard";

export const Route = createFileRoute("/dashboard/price-lists/$priceListId")({
  component: RouteComponent,
});

function RouteComponent() {
  const { priceListId } = Route.useParams();
  return <DashboardPriceListDetail key={priceListId} priceListId={priceListId} />;
}
