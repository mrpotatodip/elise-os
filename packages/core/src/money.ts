export type MinorUnits = number;

const AMOUNT = /^(\d{1,9})(?:\.(\d{1,2}))?$/u;

// -----
// Read as whole units and hundredths, so no amount passes through a fraction.
// -----
export const parseAmount = (text: string): MinorUnits | null => {
  const match = AMOUNT.exec(text.trim());
  if (match === null) return null;
  const [, units = "", cents = ""] = match;
  return Number(units) * 100 + Number(cents.padEnd(2, "0"));
};

export function splitByWeights(total: MinorUnits, weights: readonly number[]): MinorUnits[] {
  if (!Number.isSafeInteger(total)) throw new RangeError(`Total must be an integer amount in minor units: ${total}`);
  if (weights.length === 0) throw new RangeError("Need at least one weight");
  if (weights.some((weight) => !Number.isSafeInteger(weight) || weight < 0)) {
    throw new RangeError("Weights must be non-negative integers");
  }
  const weightSum = weights.reduce((sum, weight) => sum + weight, 0);
  if (weightSum === 0) throw new RangeError("Weights must not all be zero");

  const shares = weights.slice(0, -1).map((weight) => Math.trunc((total * weight) / weightSum));
  const allocated = shares.reduce((sum, share) => sum + share, 0);
  return [...shares, total - allocated];
}
