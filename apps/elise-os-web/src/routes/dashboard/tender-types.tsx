import { createFileRoute } from "@tanstack/react-router";

import { DashboardTenderTypes } from "#/modules/dashboard";

export const Route = createFileRoute("/dashboard/tender-types")({
  component: DashboardTenderTypes,
});
