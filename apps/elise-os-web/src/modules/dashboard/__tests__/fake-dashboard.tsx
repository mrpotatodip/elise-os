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

const notFound = () =>
  Response.json({ data: null, error: { code: "NOT_FOUND", message: "Not found" } }, { status: 404 });

// -----
// The API as a map from a path to the body it answers, or to a whole response
// for a refusal. A path not listed is not found. `writes` takes each body sent.
// -----
export const fakeSend =
  (answers: ReadonlyMap<string, Answer | Response>, writes: string[] = []): typeof fetch =>
  async (input, init) => {
    const body = z.string().safeParse(init?.body);
    if (body.success) writes.push(body.data);
    const data = answers.get(String(input));
    if (data instanceof Response) return data.clone();
    return data === undefined ? notFound() : Response.json({ data, error: null });
  };

// -----
// A router stands behind, for the links, at `path`.
// -----
export const withRouter = (ui: ReactNode, path = "/") => {
  const history = createMemoryHistory({ initialEntries: [path] });
  const router = createRouter({ routeTree: createRootRoute(), history });
  return render(<RouterContextProvider router={router}>{ui}</RouterContextProvider>);
};

export const renderDashboard = (
  ui: ReactNode,
  answers: ReadonlyMap<string, Answer | Response>,
  writes: string[] = [],
) => withRouter(<DashboardProvider send={fakeSend(answers, writes)}>{ui}</DashboardProvider>);
