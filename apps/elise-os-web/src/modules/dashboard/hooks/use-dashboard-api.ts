import { createContext, use } from "react";

import type { DashboardApi } from "../api/dashboard-api.ts";

export const DashboardApiContext = createContext<DashboardApi | null>(null);

export function useDashboardApi() {
  const api = use(DashboardApiContext);
  if (api === null) throw new Error("A dashboard component is rendered outside DashboardMain");
  return api;
}
