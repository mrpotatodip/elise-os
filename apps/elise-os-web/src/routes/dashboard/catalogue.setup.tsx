import { createFileRoute } from "@tanstack/react-router";

import { DashboardCatalogueSetup } from "#/modules/dashboard";

export const Route = createFileRoute("/dashboard/catalogue/setup")({
  component: DashboardCatalogueSetup,
});
