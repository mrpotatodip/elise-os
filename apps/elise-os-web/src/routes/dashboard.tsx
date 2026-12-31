import { createFileRoute, Outlet } from "@tanstack/react-router";

import { DashboardMain, pageTitle } from "#/modules/dashboard";
import { WEB_MODULES } from "#/wiring";

// -----
// Client only and online only: who is signed in is known from the session
// cookie on each read, and no page of it is cached.
// -----
export const Route = createFileRoute("/dashboard")({
  ssr: false,
  head: ({ matches }) => ({ meta: [{ title: pageTitle(matches.at(-1)?.pathname ?? "", WEB_MODULES) }] }),
  component: RouteComponent,
});

const send: typeof fetch = (input, init) => fetch(input, init);

function RouteComponent() {
  return (
    <DashboardMain send={send} wired={WEB_MODULES}>
      <Outlet />
    </DashboardMain>
  );
}
