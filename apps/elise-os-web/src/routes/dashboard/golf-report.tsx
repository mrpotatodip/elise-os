import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

import { GolfDailyReport } from "#/modules/golf";

export const Route = createFileRoute("/dashboard/golf-report")({
  validateSearch: z.object({ date: z.iso.date().optional().catch(undefined) }),
  component: RouteComponent,
});

const send: typeof fetch = (input, init) => fetch(input, init);

function RouteComponent() {
  const { date } = Route.useSearch();
  const navigate = Route.useNavigate();
  return <GolfDailyReport send={send} date={date} onDateChange={(next) => void navigate({ search: { date: next } })} />;
}
