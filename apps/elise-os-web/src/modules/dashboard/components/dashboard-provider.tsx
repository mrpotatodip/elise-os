import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";

import { dashboardApi } from "../api/dashboard-api.ts";
import { DashboardApiContext } from "../hooks/use-dashboard-api.ts";

export type DashboardProviderProps = {
  readonly send: typeof fetch;
  readonly children: ReactNode;
};

const newQueryClient = () =>
  new QueryClient({
    defaultOptions: { queries: { networkMode: "always", retry: false }, mutations: { networkMode: "always" } },
  });

export function DashboardProvider({ send, children }: DashboardProviderProps) {
  const [queryClient] = useState(newQueryClient);
  const [api] = useState(() => dashboardApi(send));
  return (
    <QueryClientProvider client={queryClient}>
      <DashboardApiContext value={api}>
        <div data-app="dashboard">{children}</div>
      </DashboardApiContext>
    </QueryClientProvider>
  );
}
