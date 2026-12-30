import { SkuChargeTypeBodySchema, SkuChargeTypeSchema, type SkuChargeTypeBody } from "@repo/contracts";

import { apiClient } from "#/lib/api-client";

export const golfChargeTypesApi = (send: typeof fetch) => {
  const api = apiClient(send);
  return {
    list: () => api(SkuChargeTypeSchema.array(), "/golf/skus"),
    set: (skuId: string, body: SkuChargeTypeBody) =>
      api(SkuChargeTypeSchema, `/golf/skus/${skuId}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(SkuChargeTypeBodySchema.parse(body)),
      }),
  };
};
