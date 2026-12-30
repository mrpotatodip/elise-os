import { createFileRoute } from "@tanstack/react-router";

import { DashboardCustomerGroups } from "#/modules/dashboard";

export const Route = createFileRoute("/dashboard/customers/groups")({
  component: DashboardCustomerGroups,
});
