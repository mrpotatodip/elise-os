import { createFileRoute } from "@tanstack/react-router";

import { DashboardHome } from "#/modules/dashboard";
import { GolfToday } from "#/modules/golf";

export const Route = createFileRoute("/dashboard/")({
  component: HomePage,
});

const send: typeof fetch = (input, init) => fetch(input, init);

function HomePage() {
  return <DashboardHome extra={<GolfToday send={send} />} />;
}
