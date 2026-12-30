import { keepPreviousData, queryOptions, useQuery } from "@tanstack/react-query";

import type { ProductQuery } from "@repo/contracts";

import type { DashboardApi } from "../api/dashboard-api.ts";
import { useDashboardApi } from "./use-dashboard-api.ts";
import { dashboardKeys, useDashboardMe } from "./use-dashboard.ts";

export const dashboardCatalogueKeys = {
  all: (tenantId: string) => [...dashboardKeys.all, "catalogue", tenantId] as const,
  products: (tenantId: string, query: ProductQuery) =>
    [...dashboardCatalogueKeys.all(tenantId), "products", query] as const,
  product: (tenantId: string, productId: string) =>
    [...dashboardCatalogueKeys.all(tenantId), "product", productId] as const,
  categories: (tenantId: string) => [...dashboardCatalogueKeys.all(tenantId), "categories"] as const,
  taxClasses: (tenantId: string) => [...dashboardCatalogueKeys.all(tenantId), "tax-classes"] as const,
  modifierGroups: (tenantId: string) => [...dashboardCatalogueKeys.all(tenantId), "modifier-groups"] as const,
  bundle: (tenantId: string, skuId: string) => [...dashboardCatalogueKeys.all(tenantId), "bundle", skuId] as const,
};

export const dashboardCatalogueQueries = {
  products: (api: DashboardApi, tenantId: string, query: ProductQuery) =>
    queryOptions({
      queryKey: dashboardCatalogueKeys.products(tenantId, query),
      queryFn: () => api.catalogue.products(query),
      placeholderData: keepPreviousData,
    }),
  product: (api: DashboardApi, tenantId: string, productId: string) =>
    queryOptions({
      queryKey: dashboardCatalogueKeys.product(tenantId, productId),
      queryFn: () => api.catalogue.product(productId),
    }),
  categories: (api: DashboardApi, tenantId: string) =>
    queryOptions({ queryKey: dashboardCatalogueKeys.categories(tenantId), queryFn: api.catalogue.categories }),
  taxClasses: (api: DashboardApi, tenantId: string) =>
    queryOptions({ queryKey: dashboardCatalogueKeys.taxClasses(tenantId), queryFn: api.catalogue.taxClasses }),
  modifierGroups: (api: DashboardApi, tenantId: string) =>
    queryOptions({
      queryKey: dashboardCatalogueKeys.modifierGroups(tenantId),
      queryFn: api.catalogue.modifierGroups,
    }),
  bundle: (api: DashboardApi, tenantId: string, skuId: string) =>
    queryOptions({
      queryKey: dashboardCatalogueKeys.bundle(tenantId, skuId),
      queryFn: () => api.catalogue.bundle(skuId),
    }),
};

const useTenantId = () => useDashboardMe().data?.tenantId ?? "";

export const useDashboardProducts = (query: ProductQuery) =>
  useQuery(dashboardCatalogueQueries.products(useDashboardApi(), useTenantId(), query));

export const useDashboardProduct = (productId: string) =>
  useQuery(dashboardCatalogueQueries.product(useDashboardApi(), useTenantId(), productId));

export const useDashboardCategories = () =>
  useQuery(dashboardCatalogueQueries.categories(useDashboardApi(), useTenantId()));

export const useDashboardTaxClasses = () =>
  useQuery(dashboardCatalogueQueries.taxClasses(useDashboardApi(), useTenantId()));

export const useDashboardModifierGroups = () =>
  useQuery(dashboardCatalogueQueries.modifierGroups(useDashboardApi(), useTenantId()));

export const useDashboardBundle = (skuId: string) =>
  useQuery(dashboardCatalogueQueries.bundle(useDashboardApi(), useTenantId(), skuId));

export const useDashboardMayEditCatalogue = () =>
  useDashboardMe().data?.permissions?.includes("catalogue.manage") === true;
