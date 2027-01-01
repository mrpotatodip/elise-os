import type { RoundFeeType, TerminalCopy } from "@repo/contracts";
import { ROUND_FEE_TYPES } from "@repo/golf";

import type { TillOrder } from "#/modules/shared";

const FEE_NAMES = {
  green: "Green fee",
  cart: "Cart fee",
  users: "User's fee",
  caddie: "Caddie fee",
  insurance: "Insurance fee",
  environmental: "Environmental fee",
} satisfies Record<RoundFeeType, string>;

const listed = new Intl.ListFormat("en-GB");

// -----
// The question when SKUs about to be sold hold a fee the round already has. A
// line that is not among the orders is paid, and still counts.
// -----
export const repeatedFeeQuestion = (
  copy: TerminalCopy,
  roundLines: readonly TillRoundLine[],
  orders: readonly TillOrder[],
  skuIds: readonly string[],
): string | null => {
  const voided = new Set(
    orders.flatMap((order) => order.lines.filter((line) => order.voided || line.status === "void")).map(({ id }) => id),
  );
  const held = new Set(roundLines.filter((line) => !voided.has(line.lineId)).map((line) => line.chargeType));
  const added = new Set(copy.golf?.feeSkus.filter((fee) => skuIds.includes(fee.skuId)).map((fee) => fee.chargeType));
  const repeated = ROUND_FEE_TYPES.filter((type) => held.has(type) && added.has(type));
  if (repeated.length === 0) return null;
  const names = listed.format(repeated.map((type) => FEE_NAMES[type]));
  return `${names} ${repeated.length === 1 ? "is" : "are"} already on this round. Add it again?`;
};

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
