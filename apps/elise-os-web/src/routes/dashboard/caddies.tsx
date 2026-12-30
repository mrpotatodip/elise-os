import { createFileRoute } from "@tanstack/react-router";

import { GolfCaddies } from "#/modules/golf";

export const Route = createFileRoute("/dashboard/caddies")({
  component: RouteComponent,
});

const send: typeof fetch = (input, init) => fetch(input, init);

function RouteComponent() {
  return <GolfCaddies send={send} />;
}
