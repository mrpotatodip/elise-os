import { MutationCache, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { z } from "zod";

import { Toaster } from "#/components/ui/sonner";

import { dashboardApi } from "../api/dashboard-api.ts";
import { DashboardApiContext } from "../hooks/use-dashboard-api.ts";
import { useDashboardToast } from "../hooks/use-dashboard-toast.ts";

export type DashboardProviderProps = {
  readonly send: typeof fetch;
  readonly children: ReactNode;
};

const SilentMetaSchema = z.object({ silent: z.literal(true) });

// -----
// Every write says it was done, unless its screen already answers it
// (`meta.silent`). A screen with better words replaces these.
// -----
const newQueryClient = (toast: (text: string) => void) =>
  new QueryClient({
    mutationCache: new MutationCache({
      onSuccess: (_data, _variables, _context, mutation) => {
        if (!SilentMetaSchema.safeParse(mutation.meta).success) toast("Saved");
      },
    }),
    defaultOptions: { queries: { networkMode: "always", retry: false }, mutations: { networkMode: "always" } },
  });

export function DashboardProvider({ send, children }: DashboardProviderProps) {
  const toast = useDashboardToast();
  const [queryClient] = useState(() => newQueryClient(toast));
  const [api] = useState(() => dashboardApi(send));
  return (
    <QueryClientProvider client={queryClient}>
      <DashboardApiContext value={api}>
        <div data-app="dashboard">{children}</div>
        <Toaster />
      </DashboardApiContext>
    </QueryClientProvider>
  );
}
