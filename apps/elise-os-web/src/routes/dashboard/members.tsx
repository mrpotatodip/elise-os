import { createFileRoute } from "@tanstack/react-router";

import { GolfMembers } from "#/modules/golf";

export const Route = createFileRoute("/dashboard/members")({
  component: RouteComponent,
});

const send: typeof fetch = (input, init) => fetch(input, init);

function RouteComponent() {
  return <GolfMembers send={send} />;
}
