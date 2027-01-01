import type { RoundFeeType, TerminalCopy } from "@repo/contracts";

// -----
// A fee line of a round. A copy from an older server names the fee SKUs but
// not their charge types.
// -----
export type TillRoundLine = { readonly lineId: string; readonly chargeType: RoundFeeType | null };

// -----
// The lines that sell a fee of a round, which join it as the server joins them.
// -----
export const feeLines = (
  copy: TerminalCopy,
  lines: readonly { readonly id: string; readonly skuId: string }[],
): TillRoundLine[] => {
  const fees = new Set(copy.golf?.feeSkuIds);
  const types = new Map(copy.golf?.feeSkus.map((fee) => [fee.skuId, fee.chargeType]));
  return lines
    .filter((line) => fees.has(line.skuId))
    .map(({ id, skuId }) => ({ lineId: id, chargeType: types.get(skuId) ?? null }));
};
