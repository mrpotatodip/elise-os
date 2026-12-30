import { createFileRoute } from "@tanstack/react-router";

import { DashboardRoles } from "#/modules/dashboard";

export const Route = createFileRoute("/dashboard/roles")({
  component: DashboardRoles,
});
