import type { MinorUnits } from "@repo/core";

// -----
// (price + modifier prices) × quantity. Prices are minor units and a quantity
// is a whole number, so the product is exact and nothing is rounded yet.
// -----
export function lineNet(unitPrice: MinorUnits, modifierPrices: readonly MinorUnits[], quantity: number): MinorUnits {
  const net = modifierPrices.reduce((sum, price) => sum + price, unitPrice) * quantity;
  if (!Number.isSafeInteger(net)) throw new RangeError(`A line's net must be an exact integer amount: ${net}`);
  return net;
}

export const orderTotal = (lines: readonly { readonly net: MinorUnits }[]): MinorUnits =>
  lines.reduce((sum, line) => sum + line.net, 0);
