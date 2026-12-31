import { useDashboardProducts } from "./use-dashboard-catalogue.ts";

// -----
// Each SKU's product, by the name a person knows it by: "Green fee 18 holes"
// reads before "GF-1".
// -----
export const useDashboardSkuProducts = () => {
  const active = useDashboardProducts({ archived: "false" });
  const archived = useDashboardProducts({ archived: "true" });
  const found = new Map(
    [...(active.data ?? []), ...(archived.data ?? [])].flatMap((product) =>
      product.skus.map(
        (sku) => [sku.id, { productId: product.id, name: `${product.name} ${sku.variant}`.trim() }] as const,
      ),
    ),
  );
  return (skuId: string) => found.get(skuId);
};
