import { createRouter } from "@tanstack/react-router";

import { registerServiceWorker } from "#/lib/register-service-worker";

import { routeTree } from "./routeTree.gen";

export function getRouter() {
  registerServiceWorker();
  return createRouter({ routeTree, scrollRestoration: true });
}

declare module "@tanstack/react-router" {
  interface Register {
    router: ReturnType<typeof getRouter>;
  }
}
