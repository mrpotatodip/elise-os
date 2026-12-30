import { createFileRoute } from "@tanstack/react-router";

import { DashboardImport } from "#/modules/dashboard";

export const Route = createFileRoute("/dashboard/import")({
  component: DashboardImport,
});
