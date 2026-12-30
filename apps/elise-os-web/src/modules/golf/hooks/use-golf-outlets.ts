import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { idAt, parseInstant } from "@repo/core";
import { useState } from "react";

import { dashboardKeys } from "#/modules/dashboard";

import { golfOutletsApi } from "../api/golf-outlets-api.ts";

// -----
// Under the dashboard's root, so signing out or switching tenant drops them.
// -----
export const golfKeys = {
  all: [...dashboardKeys.all, "golf"] as const,
  outlets: (storeId: string) => [...golfKeys.all, "outlets", storeId] as const,
};

export const golfQueries = {
  outlets: (send: typeof fetch, storeId: string) =>
    queryOptions({ queryKey: golfKeys.outlets(storeId), queryFn: () => golfOutletsApi(send).list(storeId) }),
};

export const useGolfOutlets = (send: typeof fetch, storeId: string) => useQuery(golfQueries.outlets(send, storeId));

const newOutletId = () => idAt<"Command">(parseInstant(Date.now()), crypto.getRandomValues(new Uint8Array(10)));

export function useGolfActions(send: typeof fetch, storeId: string) {
  const [api] = useState(() => golfOutletsApi(send));
  const queryClient = useQueryClient();
  const reread = () => queryClient.invalidateQueries({ queryKey: golfKeys.outlets(storeId) });

  const addOutlet = useMutation({
    mutationFn: (name: string) => api.add({ id: newOutletId(), storeId, name }),
    onSuccess: reread,
  });
  const assignTerminal = useMutation({
    mutationFn: ({ terminalId, outletId }: { terminalId: string; outletId: string | null }) =>
      api.assign(terminalId, outletId),
    onSuccess: reread,
  });
  return { addOutlet, assignTerminal };
}
