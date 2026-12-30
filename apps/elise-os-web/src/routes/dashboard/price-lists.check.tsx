import { createFileRoute } from "@tanstack/react-router";

import { DashboardPriceCheck } from "#/modules/dashboard";

export const Route = createFileRoute("/dashboard/price-lists/check")({
  component: DashboardPriceCheck,
});
