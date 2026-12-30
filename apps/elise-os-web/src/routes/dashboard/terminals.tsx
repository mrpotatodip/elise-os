import { createFileRoute } from "@tanstack/react-router";

import { DashboardTerminals } from "#/modules/dashboard";

export const Route = createFileRoute("/dashboard/terminals")({
  component: DashboardTerminals,
});
