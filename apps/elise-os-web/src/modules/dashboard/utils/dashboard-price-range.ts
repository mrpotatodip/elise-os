// -----
// "PHP 295.00", or "PHP 1,500 to 2,500" when the SKUs differ. Whole amounts in a
// range drop their cents.
// -----
export const priceRange = (prices: readonly number[], money: (minor: number) => string) => {
  if (prices.length === 0) return null;
  const low = Math.min(...prices);
  const high = Math.max(...prices);
  if (low === high) return money(low);
  const short = (minor: number) => money(minor).replace(/\.00$/, "");
  return `${short(low)} to ${short(high).replace(/^(-?)\D+/, "$1")}`;
};
