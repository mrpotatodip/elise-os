import { businessDateOf, splitByWeights } from "@repo/core";

import type { BundleLine, BundleRefusal, PriceData, ResolvedBundle, Sale } from "./catalogue-types.ts";
import { catchAllStandardPrice, resolvePrice } from "./resolve-price.ts";

export function resolveBundle(sale: Sale, data: PriceData): ResolvedBundle | BundleRefusal {
  const bundle = data.bundles.get(sale.skuId);
  if (bundle === undefined) return { refused: "not_a_bundle", skuId: sale.skuId };
  const head = resolvePrice(sale, data);
  if ("refused" in head) return head;

  const date = businessDateOf(sale.at, sale.clock);
  const fixed = new Map<number, BundleLine>();
  const shareWeights: number[] = [];
  const shareIndexes: number[] = [];
  const shareStandards: number[] = [];

  for (const [index, component] of bundle.components.entries()) {
    if (data.skus.get(component.skuId)?.archived === true) return { refused: "sku_archived", skuId: component.skuId };
    if (component.pricing === "fixed") {
      const price = resolvePrice({ ...sale, skuId: component.skuId }, data);
      if ("refused" in price) return price;
      fixed.set(index, {
        skuId: component.skuId,
        quantity: component.quantity,
        pricing: "fixed",
        amount: price.unitPrice * component.quantity,
        standardPrice: price.standardPrice,
        unitPrice: price.unitPrice,
        priceRowId: price.priceRowId,
      });
      continue;
    }
    const standard = catchAllStandardPrice(component.skuId, date, data);
    if (standard === null) return { refused: "no_standard_price", skuId: component.skuId };
    shareIndexes.push(index);
    shareStandards.push(standard);
    shareWeights.push(standard * component.quantity);
  }

  const fixedTotal = [...fixed.values()].reduce((sum, line) => sum + line.amount, 0);
  if (head.unitPrice < fixedTotal) return { refused: "bundle_below_fixed_parts", skuId: sale.skuId };
  if (!shareWeights.some((weight) => weight > 0)) return { refused: "bundle_has_no_share_weight", skuId: sale.skuId };

  const shares = splitByWeights(head.unitPrice - fixedTotal, shareWeights);
  const lines = bundle.components.map((component, index): BundleLine => {
    const fixedLine = fixed.get(index);
    if (fixedLine !== undefined) return fixedLine;
    const position = shareIndexes.indexOf(index);
    const amount = shares[position] ?? 0;
    return {
      skuId: component.skuId,
      quantity: component.quantity,
      pricing: "share",
      amount,
      standardPrice: shareStandards[position] ?? 0,
      unitPrice: Math.trunc(amount / component.quantity),
      priceRowId: head.priceRowId,
    };
  });
  return { bundle: head, lines };
}
