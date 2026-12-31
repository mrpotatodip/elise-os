import { createFileRoute } from "@tanstack/react-router";

import { DashboardTenantModules } from "#/modules/dashboard";

export const Route = createFileRoute("/dashboard/modules")({
  component: DashboardTenantModules,
});
