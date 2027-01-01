import type { TerminalCopy } from "@repo/contracts";

import type { TillOrder } from "#/modules/shared";

import { archivedSkuIds, orderPrices } from "./terminal-pricing.ts";

type Group = TerminalCopy["catalogue"]["modifierGroups"][number];

// -----
// A choice says what it adds to the price, or null when the till cannot price
// it.
// -----
export type TillGroup = Omit<Group, "choices"> & {
  readonly choices: readonly (Group["choices"][number] & { readonly price: number | null })[];
};

export type TillItem = {
  readonly skuId: string;
  readonly name: string;
  readonly price: number;
  readonly categoryId: string;
  // -----
  // The product and this SKU's variant of it, to offer one product once.
  // -----
  readonly productId: string;
  readonly product: string;
  readonly variant: string;
  readonly groups: readonly TillGroup[];
  readonly bundled: boolean;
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
  const archived = archivedSkuIds(copy);
  return skus.flatMap((sku) => {
    const product = products.find((each) => each.id === sku.productId);
    if (product === undefined || archived.has(sku.id) || !sku.soldAlone || sku.openPrice) return [];
    const price = prices.price(sku.id);
    if (price === null) return [];
    const groups = modifierGroups
      .filter((group) => product.modifierGroupIds.includes(group.id))
      .map((group) => ({
        ...group,
        choices: group.choices
          .filter((choice) => !archived.has(choice.skuId))
          .map((choice) => ({ ...choice, price: prices.price(choice.skuId)?.unitPrice ?? null })),
      }));
    const item = { skuId: sku.id, name: skuName(copy, sku.id), price: price.unitPrice, variant: sku.variant };
    const bundled = copy.catalogue.bundles.some((bundle) => bundle.skuId === sku.id);
    return [{ ...item, bundled, productId: product.id, product: product.name, categoryId: product.categoryId, groups }];
  });
}
