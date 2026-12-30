import { createFileRoute } from "@tanstack/react-router";

import { DashboardPriceLists } from "#/modules/dashboard";

export const Route = createFileRoute("/dashboard/price-lists/")({
  component: DashboardPriceLists,
});
