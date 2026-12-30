import { createFileRoute } from "@tanstack/react-router";

import { DashboardProductList } from "#/modules/dashboard";

export const Route = createFileRoute("/dashboard/catalogue/")({
  component: DashboardProductList,
});
