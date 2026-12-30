import { queryOptions, useQuery } from "@tanstack/react-query";

import type { QuoteQuery } from "@repo/contracts";

import type { DashboardApi } from "../api/dashboard-api.ts";
import { useDashboardApi } from "./use-dashboard-api.ts";
import { dashboardKeys, useDashboardMe } from "./use-dashboard.ts";

export const dashboardPriceKeys = {
  all: (tenantId: string) => [...dashboardKeys.all, "prices", tenantId] as const,
  lists: (tenantId: string) => [...dashboardPriceKeys.all(tenantId), "lists"] as const,
  rows: (tenantId: string, listId: string) => [...dashboardPriceKeys.all(tenantId), "rows", listId] as const,
  channels: (tenantId: string) => [...dashboardPriceKeys.all(tenantId), "channels"] as const,
  customerGroups: (tenantId: string) => [...dashboardPriceKeys.all(tenantId), "customer-groups"] as const,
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
  customerGroups: (api: DashboardApi, tenantId: string) =>
    queryOptions({ queryKey: dashboardPriceKeys.customerGroups(tenantId), queryFn: api.prices.customerGroups }),
};

const useTenantId = () => useDashboardMe().data?.tenantId ?? "";

export const useDashboardPriceLists = () => useQuery(dashboardPriceQueries.lists(useDashboardApi(), useTenantId()));

export const useDashboardPriceRows = (listId: string) =>
  useQuery(dashboardPriceQueries.rows(useDashboardApi(), useTenantId(), listId));

export const useDashboardChannels = () => useQuery(dashboardPriceQueries.channels(useDashboardApi(), useTenantId()));

export const useDashboardCustomerGroups = () =>
  useQuery(dashboardPriceQueries.customerGroups(useDashboardApi(), useTenantId()));

export const useDashboardQuote = (query: QuoteQuery | undefined) => {
  const api = useDashboardApi();
  return useQuery({
    queryKey: dashboardPriceKeys.quote(useTenantId(), query),
    queryFn: () => (query === undefined ? null : api.prices.quote(query)),
    enabled: query !== undefined,
    retry: false,
  });
};

export const useDashboardMayEditPrices = () => useDashboardMe().data?.permissions?.includes("price.manage") === true;
