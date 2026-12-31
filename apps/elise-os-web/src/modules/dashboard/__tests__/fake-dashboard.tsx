import { createMemoryHistory, createRootRoute, createRouter, RouterContextProvider } from "@tanstack/react-router";
import { render } from "@testing-library/react";
import type { ReactNode } from "react";
import { z } from "zod";

import type { Me } from "@repo/contracts";

import { DashboardProvider } from "../components/dashboard-provider.tsx";

export const TENANT_ID = "01900000-0000-7000-8000-000000000001";

export const me = (extra: Partial<Me> = {}): Me => ({
  login: { id: "01900000-0000-7000-8000-000000000002", email: "ana@example.com", name: "Ana" },
  tenants: [{ id: TENANT_ID, name: "Harbour" }],
  tenantId: TENANT_ID,
  permissions: [],
  modules: ["pos"],
  ...extra,
});

export type Answer = Me | z.core.util.JSONType;

// -----
// The API as a map from a path to the body it answers. A path not listed is not
// found. A router stands behind, for the links. `writes` takes each body sent.
// -----
export const renderDashboard = (ui: ReactNode, answers: ReadonlyMap<string, Answer>, writes: string[] = []) => {
  const send: typeof fetch = async (input, init) => {
    const body = z.string().safeParse(init?.body);
    if (body.success) writes.push(body.data);
    const data = answers.get(String(input));
    return data === undefined
      ? Response.json({ data: null, error: { code: "NOT_FOUND", message: "Not found" } }, { status: 404 })
      : Response.json({ data, error: null });
  };
  const router = createRouter({ routeTree: createRootRoute(), history: createMemoryHistory() });
  return render(
    <RouterContextProvider router={router}>
      <DashboardProvider send={send}>{ui}</DashboardProvider>
    </RouterContextProvider>,
  );
};
