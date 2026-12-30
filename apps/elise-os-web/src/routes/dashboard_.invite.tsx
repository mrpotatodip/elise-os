import { createFileRoute, useLocation } from "@tanstack/react-router";

import { DashboardInviteMain } from "#/modules/dashboard";

// -----
// Outside the dashboard's layout: whoever opens it may have no login yet.
// -----
export const Route = createFileRoute("/dashboard_/invite")({
  ssr: false,
  head: () => ({ meta: [{ title: "Elise OS" }] }),
  component: RouteComponent,
});

const send: typeof fetch = (input, init) => fetch(input, init);

function RouteComponent() {
  const token = useLocation({ select: (location) => location.hash });
  return <DashboardInviteMain send={send} token={token} />;
}
