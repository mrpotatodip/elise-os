import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import type { CreateCaddieBody, UpdateCaddieBody } from "@repo/contracts";

import { useDashboardTenantId } from "#/modules/dashboard";

import { golfCaddiesApi } from "../api/golf-caddies-api.ts";
import { golfKeys } from "./golf-keys.ts";

export const golfCaddieQueries = {
  caddies: (send: typeof fetch, tenantId: string) =>
    queryOptions({ queryKey: golfKeys.caddies(tenantId), queryFn: () => golfCaddiesApi(send).list() }),
};

export const useGolfCaddies = (send: typeof fetch) => useQuery(golfCaddieQueries.caddies(send, useDashboardTenantId()));

export function useGolfCaddieActions(send: typeof fetch) {
  const [api] = useState(() => golfCaddiesApi(send));
  const queryClient = useQueryClient();
  const tenantId = useDashboardTenantId();
  const reread = () => queryClient.invalidateQueries({ queryKey: golfKeys.caddies(tenantId) });

  const addCaddie = useMutation({ mutationFn: (body: CreateCaddieBody) => api.add(body), onSuccess: reread });
  const changeCaddie = useMutation({
    mutationFn: ({ caddieId, change }: { caddieId: string; change: UpdateCaddieBody }) => api.change(caddieId, change),
    onSuccess: reread,
  });
  return { addCaddie, changeCaddie };
}
