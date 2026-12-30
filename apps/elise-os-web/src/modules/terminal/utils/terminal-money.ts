const AMOUNT = /^(\d{1,9})(?:\.(\d{1,2}))?$/u;

export const formatAmount = (minor: number) => {
  const size = Math.abs(minor);
  const cents = String(size % 100).padStart(2, "0");
  return `${minor < 0 ? "-" : ""}${(size - (size % 100)) / 100}.${cents}`;
};

// -----
// Read as whole units and hundredths, so no amount passes through a fraction.
// -----
export const parseAmount = (text: string): number | null => {
  const match = AMOUNT.exec(text.trim());
  if (match === null) return null;
  const [, units = "", cents = ""] = match;
  return Number(units) * 100 + Number(cents.padEnd(2, "0"));
};
