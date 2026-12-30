import { createFileRoute } from "@tanstack/react-router";

import { GolfOutlets } from "#/modules/golf";

export const Route = createFileRoute("/dashboard/outlets")({
  component: RouteComponent,
});

const send: typeof fetch = (input, init) => fetch(input, init);

function RouteComponent() {
  return <GolfOutlets send={send} />;
}
