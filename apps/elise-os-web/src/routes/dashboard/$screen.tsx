import { createFileRoute } from "@tanstack/react-router";

import { DashboardPlaceholder } from "#/modules/dashboard";

export const Route = createFileRoute("/dashboard/$screen")({
  component: DashboardPlaceholder,
});
