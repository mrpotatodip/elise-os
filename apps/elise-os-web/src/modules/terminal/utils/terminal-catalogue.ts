import type { TerminalCopy } from "@repo/contracts";

import { orderPrices } from "./terminal-pricing.ts";
import type { TillOrder } from "./terminal-view.ts";

export type TillItem = {
  readonly skuId: string;
  readonly name: string;
  readonly price: number;
  readonly categoryId: string;
  readonly groups: TerminalCopy["catalogue"]["modifierGroups"];
};

export const skuName = ({ catalogue }: TerminalCopy, skuId: string) => {
  const sku = catalogue.skus.find((each) => each.id === skuId);
  const product = catalogue.products.find((each) => each.id === sku?.productId);
  return [product?.name ?? "Unknown item", sku?.variant].filter(Boolean).join(" ");
};

// -----
// What the till offers on an order: every SKU sold alone that it can price. An
// open-price SKU has no price in the terminal copy and is not offered.
// -----
export function tillItems(copy: TerminalCopy, order: TillOrder, at: number): TillItem[] {
  const prices = orderPrices(copy, order, at);
  const { products, skus, modifierGroups } = copy.catalogue;
  return skus.flatMap((sku) => {
    const product = products.find((each) => each.id === sku.productId);
    if (product === undefined || product.archived || sku.archived || !sku.soldAlone || sku.openPrice) return [];
    const price = prices.price(sku.id);
    if (price === null) return [];
    const groups = modifierGroups.filter((group) => product.modifierGroupIds.includes(group.id));
    return [
      { skuId: sku.id, name: skuName(copy, sku.id), price: price.unitPrice, categoryId: product.categoryId, groups },
    ];
  });
}
