import { createRouter } from "@tanstack/react-router";

import { dashboardAddress } from "#/modules/dashboard";

import { routeTree } from "./routeTree.gen";

export function getRouter() {
  return createRouter({ routeTree, scrollRestoration: true, rewrite: dashboardAddress });
}

declare module "@tanstack/react-router" {
  interface Register {
    router: ReturnType<typeof getRouter>;
  }
}
