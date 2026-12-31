import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { readPickedStore, writePickedStore } from "../utils/dashboard-store-choice.ts";
import { dashboardKeys } from "./use-dashboard.ts";

export function useDashboardPickedStore(tenantId: string) {
  const saved = useQuery({
    queryKey: [...dashboardKeys.all, "picked-store", tenantId],
    queryFn: () => readPickedStore(tenantId),
    staleTime: Number.POSITIVE_INFINITY,
  });
  const [picked, setPicked] = useState<string>();
  const pick = (storeId: string) => {
    setPicked(storeId);
    void writePickedStore(tenantId, storeId);
  };
  return { picked: picked ?? saved.data ?? undefined, reading: saved.isPending, pick };
}
