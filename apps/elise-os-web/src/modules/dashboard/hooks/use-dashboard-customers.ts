import { keepPreviousData, queryOptions, useQuery } from "@tanstack/react-query";

import type { DashboardApi } from "../api/dashboard-api.ts";
import { useDashboardApi } from "./use-dashboard-api.ts";
import { dashboardKeys, useDashboardMe } from "./use-dashboard.ts";

export const dashboardCustomerKeys = {
  all: (tenantId: string) => [...dashboardKeys.all, "customers", tenantId] as const,
  list: (tenantId: string, q: string, page: number) =>
    [...dashboardCustomerKeys.all(tenantId), "list", q, page] as const,
  one: (tenantId: string, partyId: string) => [...dashboardCustomerKeys.all(tenantId), "one", partyId] as const,
  groups: (tenantId: string) => [...dashboardCustomerKeys.all(tenantId), "groups"] as const,
};

export const dashboardCustomerQueries = {
  list: (api: DashboardApi, tenantId: string, q: string, page: number) =>
    queryOptions({
      queryKey: dashboardCustomerKeys.list(tenantId, q, page),
      queryFn: () => api.customers.list(q, page),
      placeholderData: keepPreviousData,
    }),
  one: (api: DashboardApi, tenantId: string, partyId: string) =>
    queryOptions({
      queryKey: dashboardCustomerKeys.one(tenantId, partyId),
      queryFn: () => api.customers.read(partyId),
    }),
  groups: (api: DashboardApi, tenantId: string) =>
    queryOptions({ queryKey: dashboardCustomerKeys.groups(tenantId), queryFn: api.customers.groups }),
};

const useTenantId = () => useDashboardMe().data?.tenantId ?? "";

export const useDashboardCustomers = (q: string, page: number) =>
  useQuery(dashboardCustomerQueries.list(useDashboardApi(), useTenantId(), q, page));

export const useDashboardCustomer = (partyId: string) =>
  useQuery(dashboardCustomerQueries.one(useDashboardApi(), useTenantId(), partyId));

export const useDashboardCustomerGroups = () =>
  useQuery(dashboardCustomerQueries.groups(useDashboardApi(), useTenantId()));

export const useDashboardMayManageCustomers = () =>
  useDashboardMe().data?.permissions?.includes("customer.manage") === true;
