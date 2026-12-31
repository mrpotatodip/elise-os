import { formatAmount as plainAmount, parseAmount as parsePlain } from "#/lib/money";

export { plainAmount };

const GROUPED = /^\s*\d{1,3}(?:,\d{3})+(?:\.\d*)?\s*$/u;

// -----
// Takes an amount as the screen shows it, "5,000.00". A comma anywhere else,
// such as "5,00", is no amount.
// -----
export const parseAmount = (text: string) => parsePlain(GROUPED.test(text) ? text.replaceAll(",", "") : text);

// -----
// With thousands grouped, for reading. A field takes `plainAmount`, easier to
// edit.
// -----
export const formatAmount = (minor: number) => plainAmount(minor).replace(/\B(?=(\d{3})+\.)/gu, ",");
