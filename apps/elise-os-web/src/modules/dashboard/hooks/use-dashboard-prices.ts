import { queryOptions, useQuery } from "@tanstack/react-query";

import type { QuoteQuery } from "@repo/contracts";

import type { DashboardApi } from "../api/dashboard-api.ts";
import { useDashboardApi } from "./use-dashboard-api.ts";
import { dashboardKeys, useDashboardTenantId } from "./use-dashboard.ts";

export const dashboardPriceKeys = {
  all: (tenantId: string) => [...dashboardKeys.all, "prices", tenantId] as const,
  lists: (tenantId: string) => [...dashboardPriceKeys.all(tenantId), "lists"] as const,
  rows: (tenantId: string, listId: string) => [...dashboardPriceKeys.all(tenantId), "rows", listId] as const,
  channels: (tenantId: string) => [...dashboardPriceKeys.all(tenantId), "channels"] as const,
  quote: (tenantId: string, query: QuoteQuery | undefined) =>
    [...dashboardPriceKeys.all(tenantId), "quote", query] as const,
};

export const dashboardPriceQueries = {
  lists: (api: DashboardApi, tenantId: string) =>
    queryOptions({ queryKey: dashboardPriceKeys.lists(tenantId), queryFn: api.prices.lists }),
  rows: (api: DashboardApi, tenantId: string, listId: string) =>
    queryOptions({ queryKey: dashboardPriceKeys.rows(tenantId, listId), queryFn: () => api.prices.rows(listId) }),
  channels: (api: DashboardApi, tenantId: string) =>
    queryOptions({ queryKey: dashboardPriceKeys.channels(tenantId), queryFn: api.prices.channels }),
};

export const useDashboardPriceLists = () =>
  useQuery(dashboardPriceQueries.lists(useDashboardApi(), useDashboardTenantId()));

// -----
// Waits while there is no list to read yet.
// -----
export const useDashboardPriceRows = (listId: string | undefined) =>
  useQuery({
    ...dashboardPriceQueries.rows(useDashboardApi(), useDashboardTenantId(), listId ?? ""),
    enabled: listId !== undefined,
  });

export const useDashboardChannels = () =>
  useQuery(dashboardPriceQueries.channels(useDashboardApi(), useDashboardTenantId()));

export const useDashboardQuote = (query: QuoteQuery | undefined) => {
  const api = useDashboardApi();
  return useQuery({
    queryKey: dashboardPriceKeys.quote(useDashboardTenantId(), query),
    queryFn: () => (query === undefined ? null : api.prices.quote(query)),
    enabled: query !== undefined,
    retry: false,
  });
};
