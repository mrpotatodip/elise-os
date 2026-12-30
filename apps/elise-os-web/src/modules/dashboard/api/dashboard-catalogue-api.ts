import {
  BundleSchema,
  CategorySchema,
  CreateBundleBodySchema,
  CreateCategoryBodySchema,
  CreateModifierGroupBodySchema,
  ModifierGroupSchema,
  OfferModifierGroupBodySchema,
  ProductModifierGroupSchema,
  type CreateBundleBody,
  type CreateModifierGroupBody,
  CreateProductBodySchema,
  CreateSkuBodySchema,
  CreateTaxClassBodySchema,
  ProductListItemSchema,
  ProductSchema,
  SkuSchema,
  TaxClassSchema,
  UpdateProductBodySchema,
  UpdateSkuBodySchema,
  type CreateCategoryBody,
  type CreateProductBody,
  type CreateSkuBody,
  type CreateTaxClassBody,
  type ProductQuery,
  type UpdateProductBody,
  type UpdateSkuBody,
} from "@repo/contracts";

import { ApiFailure, apiClient } from "#/lib/api-client";

const json = (method: string, body: string): RequestInit => ({
  method,
  headers: { "content-type": "application/json" },
  body,
});

export const dashboardCatalogueApi = (send: typeof fetch) => {
  const api = apiClient(send);
  return {
    products: ({ q, categoryId, archived }: ProductQuery) => {
      const search = new URLSearchParams({ archived });
      if (q) search.set("q", q);
      if (categoryId !== undefined) search.set("categoryId", categoryId);
      return api(ProductListItemSchema.array(), `/pos/products?${search.toString()}`);
    },
    modifierGroups: () => api(ModifierGroupSchema.array(), "/pos/modifier-groups"),
    addModifierGroup: (body: CreateModifierGroupBody) =>
      api(
        ModifierGroupSchema,
        "/pos/modifier-groups",
        json("POST", JSON.stringify(CreateModifierGroupBodySchema.parse(body))),
      ),
    offerModifierGroup: (productId: string, groupId: string, position: number) =>
      api(
        ProductModifierGroupSchema,
        `/pos/products/${productId}/modifier-groups/${groupId}`,
        json("PUT", JSON.stringify(OfferModifierGroupBodySchema.parse({ position }))),
      ),
    // -----
    // `null` is a SKU that is not set up as a bundle.
    // -----
    bundle: async (skuId: string) => {
      try {
        return await api(BundleSchema, `/pos/skus/${skuId}/bundle`);
      } catch (error) {
        if (error instanceof ApiFailure && error.code === "NOT_FOUND") return null;
        throw error;
      }
    },
    addBundle: (skuId: string, body: CreateBundleBody) =>
      api(BundleSchema, `/pos/skus/${skuId}/bundle`, json("POST", JSON.stringify(CreateBundleBodySchema.parse(body)))),
    product: (productId: string) => api(ProductSchema, `/pos/products/${encodeURIComponent(productId)}`),
    categories: () => api(CategorySchema.array(), "/pos/categories"),
    taxClasses: () => api(TaxClassSchema.array(), "/pos/tax-classes"),
    addCategory: (body: CreateCategoryBody) =>
      api(CategorySchema, "/pos/categories", json("POST", JSON.stringify(CreateCategoryBodySchema.parse(body)))),
    addTaxClass: (body: CreateTaxClassBody) =>
      api(TaxClassSchema, "/pos/tax-classes", json("POST", JSON.stringify(CreateTaxClassBodySchema.parse(body)))),
    addProduct: (body: CreateProductBody) =>
      api(ProductSchema, "/pos/products", json("POST", JSON.stringify(CreateProductBodySchema.parse(body)))),
    updateProduct: (productId: string, body: UpdateProductBody) =>
      api(
        ProductSchema,
        `/pos/products/${productId}`,
        json("PATCH", JSON.stringify(UpdateProductBodySchema.parse(body))),
      ),
    addSku: (productId: string, body: CreateSkuBody) =>
      api(SkuSchema, `/pos/products/${productId}/skus`, json("POST", JSON.stringify(CreateSkuBodySchema.parse(body)))),
    updateSku: (skuId: string, body: UpdateSkuBody) =>
      api(SkuSchema, `/pos/skus/${skuId}`, json("PATCH", JSON.stringify(UpdateSkuBodySchema.parse(body)))),
  };
};
