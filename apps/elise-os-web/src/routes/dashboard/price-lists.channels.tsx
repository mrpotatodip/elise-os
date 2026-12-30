import { createFileRoute } from "@tanstack/react-router";

import { DashboardChannels } from "#/modules/dashboard";

export const Route = createFileRoute("/dashboard/price-lists/channels")({
  component: DashboardChannels,
});
