import { createFileRoute } from "@tanstack/react-router";

import { GolfChargeTypes } from "#/modules/golf";

export const Route = createFileRoute("/dashboard/charge-types")({
  component: RouteComponent,
});

const send: typeof fetch = (input, init) => fetch(input, init);

function RouteComponent() {
  return <GolfChargeTypes send={send} />;
}
