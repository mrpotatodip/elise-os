import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

import { DashboardShifts } from "#/modules/dashboard";

export const Route = createFileRoute("/dashboard/shifts/")({
  validateSearch: z.object({ date: z.iso.date().optional().catch(undefined) }),
  component: RouteComponent,
});

function RouteComponent() {
  const { date } = Route.useSearch();
  const navigate = Route.useNavigate();
  return <DashboardShifts date={date} onDateChange={(next) => void navigate({ search: { date: next } })} />;
}
