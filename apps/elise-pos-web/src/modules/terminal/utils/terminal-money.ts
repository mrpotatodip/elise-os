import { formatAmount as plainAmount } from "#/lib/money";

export { parseAmount } from "#/lib/money";
export { plainAmount };

// -----
// With thousands grouped, for reading. A field takes `plainAmount`, which
// `parseAmount` reads back.
// -----
export const formatAmount = (minor: number) => plainAmount(minor).replace(/\B(?=(\d{3})+\.)/gu, ",");
