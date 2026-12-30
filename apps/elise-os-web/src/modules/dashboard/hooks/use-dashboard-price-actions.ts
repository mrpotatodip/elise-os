import { useMutation, useQueryClient } from "@tanstack/react-query";

import type { CreateChannelBody, CreatePriceListBody, CreatePriceRowBody, UpdatePriceListBody } from "@repo/contracts";

import { useDashboardApi } from "./use-dashboard-api.ts";
import { dashboardCatalogueKeys } from "./use-dashboard-catalogue.ts";
import { dashboardPriceKeys } from "./use-dashboard-prices.ts";
import { useDashboardMe } from "./use-dashboard.ts";

export function useDashboardPriceActions() {
  const api = useDashboardApi();
  const tenantId = useDashboardMe().data?.tenantId ?? "";
  const queryClient = useQueryClient();
  // -----
  // The product list flags SKUs with no standard price, so a new price reads it
  // again too.
  // -----
  const onSuccess = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: dashboardPriceKeys.all(tenantId) }),
      queryClient.invalidateQueries({ queryKey: dashboardCatalogueKeys.all(tenantId) }),
    ]);

  const addList = useMutation({ mutationFn: (body: CreatePriceListBody) => api.prices.addList(body), onSuccess });
  const updateList = useMutation({
    mutationFn: (change: { listId: string; body: UpdatePriceListBody }) =>
      api.prices.updateList(change.listId, change.body),
    onSuccess,
  });
  const addRow = useMutation({
    mutationFn: (change: { listId: string; body: CreatePriceRowBody }) => api.prices.addRow(change.listId, change.body),
    onSuccess,
  });
  const addChannel = useMutation({
    mutationFn: (body: CreateChannelBody) => api.prices.addChannel(body),
    onSuccess,
  });
  return { addList, updateList, addRow, addChannel };
}
