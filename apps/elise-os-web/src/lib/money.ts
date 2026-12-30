export { parseAmount } from "@repo/core";

export const formatAmount = (minor: number) => {
  const size = Math.abs(minor);
  const cents = String(size % 100).padStart(2, "0");
  return `${minor < 0 ? "-" : ""}${(size - (size % 100)) / 100}.${cents}`;
};
