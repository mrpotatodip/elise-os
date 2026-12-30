// -----
// The fees of a round. A line selling one of them is joined to the round
// (ADR 0037).
// -----
export const ROUND_FEE_TYPES = ["green", "cart", "users", "caddie", "insurance", "environmental"] as const;

export type RoundFeeType = (typeof ROUND_FEE_TYPES)[number];

// -----
// `lost_key` is a charge, not a fee of a round, and only one SKU holds it.
// -----
export const CHARGE_TYPES = [...ROUND_FEE_TYPES, "lost_key"] as const;

export type ChargeType = (typeof CHARGE_TYPES)[number];
