import { useMutation, useQueryClient } from "@tanstack/react-query";

import type {
  CreateBundleBody,
  CreateCategoryBody,
  CreateModifierGroupBody,
  CreateProductBody,
  CreateSkuBody,
  CreateTaxClassBody,
  UpdateProductBody,
  UpdateSkuBody,
} from "@repo/contracts";

import { useDashboardApi } from "./use-dashboard-api.ts";
import { dashboardCatalogueKeys } from "./use-dashboard-catalogue.ts";
import { useDashboardMe } from "./use-dashboard.ts";

export function useDashboardCatalogueActions() {
  const api = useDashboardApi();
  const tenantId = useDashboardMe().data?.tenantId ?? "";
  const queryClient = useQueryClient();
  const onSuccess = () => queryClient.invalidateQueries({ queryKey: dashboardCatalogueKeys.all(tenantId) });

  const addCategory = useMutation({
    mutationFn: (body: CreateCategoryBody) => api.catalogue.addCategory(body),
    onSuccess,
  });
  const addTaxClass = useMutation({
    mutationFn: (body: CreateTaxClassBody) => api.catalogue.addTaxClass(body),
    onSuccess,
  });
  const addProduct = useMutation({
    mutationFn: (body: CreateProductBody) => api.catalogue.addProduct(body),
    onSuccess,
  });
  const updateProduct = useMutation({
    mutationFn: (change: { productId: string; body: UpdateProductBody }) =>
      api.catalogue.updateProduct(change.productId, change.body),
    onSuccess,
  });
  const addSku = useMutation({
    mutationFn: (change: { productId: string; body: CreateSkuBody }) =>
      api.catalogue.addSku(change.productId, change.body),
    onSuccess,
  });
  const updateSku = useMutation({
    mutationFn: (change: { skuId: string; body: UpdateSkuBody }) => api.catalogue.updateSku(change.skuId, change.body),
    onSuccess,
  });
  const addModifierGroup = useMutation({
    mutationFn: (body: CreateModifierGroupBody) => api.catalogue.addModifierGroup(body),
    onSuccess,
  });
  const offerModifierGroup = useMutation({
    mutationFn: (offer: { productId: string; groupId: string; position: number }) =>
      api.catalogue.offerModifierGroup(offer.productId, offer.groupId, offer.position),
    onSuccess,
  });
  const addBundle = useMutation({
    mutationFn: (change: { skuId: string; body: CreateBundleBody }) =>
      api.catalogue.addBundle(change.skuId, change.body),
    onSuccess,
  });
  return {
    addCategory,
    addTaxClass,
    addProduct,
    updateProduct,
    addSku,
    updateSku,
    addModifierGroup,
    offerModifierGroup,
    addBundle,
  };
}
