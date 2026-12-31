import type { TerminalCopy } from "@repo/contracts";

// -----
// The lines that sell a fee of a round, which join it as the server joins them.
// -----
export const feeLineIds = (copy: TerminalCopy, lines: readonly { readonly id: string; readonly skuId: string }[]) => {
  const fees = new Set(copy.golf?.feeSkuIds);
  return lines.filter((line) => fees.has(line.skuId)).map((line) => line.id);
};
