import { createFileRoute } from "@tanstack/react-router";

import { DashboardStaff } from "#/modules/dashboard";

export const Route = createFileRoute("/dashboard/staff")({
  component: DashboardStaff,
});
