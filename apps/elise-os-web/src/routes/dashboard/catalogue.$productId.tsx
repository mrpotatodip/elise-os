import { createFileRoute } from "@tanstack/react-router";

import { DashboardProductDetail } from "#/modules/dashboard";

export const Route = createFileRoute("/dashboard/catalogue/$productId")({
  component: RouteComponent,
});

function RouteComponent() {
  const { productId } = Route.useParams();
  return <DashboardProductDetail key={productId} productId={productId} />;
}
