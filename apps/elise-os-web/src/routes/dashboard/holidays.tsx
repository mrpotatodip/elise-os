import { createFileRoute } from "@tanstack/react-router";

import { DashboardHolidays } from "#/modules/dashboard";

export const Route = createFileRoute("/dashboard/holidays")({
  component: DashboardHolidays,
});
