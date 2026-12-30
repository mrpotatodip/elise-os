import { useDashboardProducts } from "./use-dashboard-catalogue.ts";

// -----
// A choice or a component keeps its SKU after the product is archived, so both
// lists are read.
// -----
export const useDashboardSkuNames = () => {
  const active = useDashboardProducts({ archived: "false" });
  const archived = useDashboardProducts({ archived: "true" });
  const names = new Map(
    [...(active.data ?? []), ...(archived.data ?? [])].flatMap((product) =>
      product.skus.map((sku) => [sku.id, `${sku.code}: ${product.name} ${sku.variant}`.trim()] as const),
    ),
  );
  return (skuId: string) => names.get(skuId) ?? "Unknown SKU";
};
