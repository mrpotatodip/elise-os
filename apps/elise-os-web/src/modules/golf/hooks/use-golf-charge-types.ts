import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import type { SkuChargeType } from "@repo/contracts";

import { useDashboardTenantId } from "#/modules/dashboard";

import { golfChargeTypesApi } from "../api/golf-charge-types-api.ts";
import { golfKeys } from "./golf-keys.ts";

export const golfChargeTypeQueries = {
  chargeTypes: (send: typeof fetch, tenantId: string) =>
    queryOptions({ queryKey: golfKeys.chargeTypes(tenantId), queryFn: () => golfChargeTypesApi(send).list() }),
};

export const useGolfChargeTypes = (send: typeof fetch) =>
  useQuery(golfChargeTypeQueries.chargeTypes(send, useDashboardTenantId()));

export function useGolfChargeTypeActions(send: typeof fetch) {
  const [api] = useState(() => golfChargeTypesApi(send));
  const queryClient = useQueryClient();
  const tenantId = useDashboardTenantId();
  // -----
  // Read again, not patched: marking the lost-key SKU clears the one that held
  // it before.
  // -----
  const setChargeType = useMutation({
    mutationFn: ({ skuId, chargeType }: SkuChargeType) => api.set(skuId, { chargeType }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: golfKeys.chargeTypes(tenantId) }),
  });
  return { setChargeType };
}
