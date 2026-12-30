import type { ProductListItem } from "@repo/contracts";

export const dashboardSkuOptions = (products: readonly ProductListItem[] | undefined) => [
  { value: "", label: "Pick a SKU" },
  ...(products ?? []).flatMap((product) =>
    product.skus
      .filter((sku) => !sku.archived)
      .map((sku) => ({ value: sku.id, label: `${sku.code}: ${product.name} ${sku.variant}`.trim() })),
  ),
];
