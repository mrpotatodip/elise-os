export { parseAmount } from "@repo/core";

export const formatAmount = (minor: number) => {
  const size = Math.abs(minor);
  const cents = String(size % 100).padStart(2, "0");
  return `${minor < 0 ? "-" : ""}${(size - (size % 100)) / 100}.${cents}`;
};

// -----
// For reading only. An amount put into an input stays `formatAmount`, which
// `parseAmount` reads back.
// -----
export const formatGrouped = (minor: number) => formatAmount(minor).replaceAll(/\B(?=(\d{3})+\.)/g, ",");
