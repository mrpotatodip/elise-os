import { createFileRoute } from "@tanstack/react-router";

import { DashboardCustomers } from "#/modules/dashboard";

export const Route = createFileRoute("/dashboard/customers/")({
  component: DashboardCustomers,
});
