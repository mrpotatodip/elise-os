import { MutationCache, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { z } from "zod";

import { dashboardApi } from "../api/dashboard-api.ts";
import { DashboardApiContext } from "../hooks/use-dashboard-api.ts";
import { DashboardToastContext } from "../hooks/use-dashboard-toast.ts";
import { dashboardToasts, type DashboardToasts } from "../utils/dashboard-toasts.ts";
import { DashboardToast } from "./dashboard-toast.tsx";

export type DashboardProviderProps = {
  readonly send: typeof fetch;
  readonly children: ReactNode;
};

const SilentMetaSchema = z.object({ silent: z.literal(true) });

// -----
// Every write says it was done, unless its screen already answers it
// (`meta.silent`). A screen with better words replaces these.
// -----
const newQueryClient = (toasts: DashboardToasts) =>
  new QueryClient({
    mutationCache: new MutationCache({
      onSuccess: (_data, _variables, _context, mutation) => {
        if (!SilentMetaSchema.safeParse(mutation.meta).success) toasts.show("Saved");
      },
    }),
    defaultOptions: { queries: { networkMode: "always", retry: false }, mutations: { networkMode: "always" } },
  });

export function DashboardProvider({ send, children }: DashboardProviderProps) {
  const [toasts] = useState(dashboardToasts);
  const [queryClient] = useState(() => newQueryClient(toasts));
  const [api] = useState(() => dashboardApi(send));
  return (
    <QueryClientProvider client={queryClient}>
      <DashboardApiContext value={api}>
        <DashboardToastContext value={toasts}>
          <div data-app="dashboard">{children}</div>
        </DashboardToastContext>
        <DashboardToast toasts={toasts} />
      </DashboardApiContext>
    </QueryClientProvider>
  );
}
