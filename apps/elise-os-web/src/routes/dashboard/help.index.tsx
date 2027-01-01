import { createFileRoute } from "@tanstack/react-router";

import { DashboardHelp } from "#/modules/dashboard";

export const Route = createFileRoute("/dashboard/help/")({
  component: DashboardHelp,
});
