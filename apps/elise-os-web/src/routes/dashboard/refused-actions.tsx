import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

import { DashboardRefusedActions } from "#/modules/dashboard";

export const Route = createFileRoute("/dashboard/refused-actions")({
  validateSearch: z.object({ status: z.enum(["open", "resolved"]).optional().catch(undefined) }),
  component: RouteComponent,
});

function RouteComponent() {
  const { status } = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <DashboardRefusedActions
      status={status ?? "open"}
      onStatusChange={(next) => void navigate({ search: { status: next } })}
    />
  );
}
