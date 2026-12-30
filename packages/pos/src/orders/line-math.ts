import { splitByWeights, type MinorUnits } from "@repo/core";

export type LineShare = { readonly quantity: number; readonly net: MinorUnits };

// -----
// The share kept on the line, then the share taken off it. Units take their
// part of the net. A share taken by amount holds no units, so the quantities of
// the shares still add up to what was sold. Null when the part is not smaller
// than the line.
// -----
export function splitLine(
  line: LineShare,
  part: { readonly quantity: number } | { readonly amount: MinorUnits },
): [LineShare, LineShare] | null {
  const byUnits = "quantity" in part;
  if (byUnits ? part.quantity >= line.quantity : part.amount >= line.net) return null;
  const keptQuantity = byUnits ? line.quantity - part.quantity : line.quantity;
  const [keptNet = 0, takenNet = 0] = byUnits
    ? splitByWeights(line.net, [keptQuantity, part.quantity])
    : [line.net - part.amount, part.amount];
  return [
    { quantity: keptQuantity, net: keptNet },
    { quantity: byUnits ? part.quantity : 0, net: takenNet },
  ];
}

// -----
// (price + modifier prices) × quantity. Prices are minor units and a quantity
// is a whole number, so the product is exact and nothing is rounded yet.
// -----
export function lineNet(unitPrice: MinorUnits, modifierPrices: readonly MinorUnits[], quantity: number): MinorUnits {
  const net = modifierPrices.reduce((sum, price) => sum + price, unitPrice) * quantity;
  if (!Number.isSafeInteger(net)) throw new RangeError(`A line's net must be an exact integer amount: ${net}`);
  return net;
}

export const orderTotal = (
  lines: readonly { readonly net: MinorUnits; readonly status: "active" | "void" }[],
): MinorUnits => lines.reduce((sum, line) => (line.status === "void" ? sum : sum + line.net), 0);
