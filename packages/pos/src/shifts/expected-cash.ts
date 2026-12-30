import type { MinorUnits } from "@repo/core";

export type CashMovements = {
  readonly cashSales: MinorUnits;
  readonly cashRefunds: MinorUnits;
  readonly paidIn: MinorUnits;
  readonly payouts: MinorUnits;
};

export const expectedCash = (
  openingFloat: MinorUnits,
  { cashSales, cashRefunds, paidIn, payouts }: CashMovements,
): MinorUnits => openingFloat + cashSales - cashRefunds + paidIn - payouts;
