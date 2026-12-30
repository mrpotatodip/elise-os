import { createFileRoute } from "@tanstack/react-router";

import { DashboardModifierGroups } from "#/modules/dashboard";

export const Route = createFileRoute("/dashboard/catalogue/modifiers")({
  component: DashboardModifierGroups,
});
