import { Effect } from "effect";
import { listStorePayments, listStoreSoldLines } from "@repo/db";

import type { CategorySold, DailySummary, TenderMoney } from "@repo/contracts";
import type { StaffContext, Tx } from "@repo/db";

import { type DbError, dbQuery, type NotFound } from "#/lib/effect-runner";
import { dateAt, storeClockOf, windowAround } from "#/lib/store-clock";

type PaymentRow = Awaited<ReturnType<typeof listStorePayments>>[number];
type SoldRow = Awaited<ReturnType<typeof listStoreSoldLines>>[number];

// -----
// A tip is part of its sale's amount. A deposit is money a sale took and could
// not allocate, so it is in the drawer and the bank with the sales.
// -----
const moneyByTender = (payments: readonly PaymentRow[]): TenderMoney[] => {
  const tenders = new Map<string, TenderMoney>();
  for (const { tenderTypeId, tenderName, kind, amount, tip } of payments) {
    const money = tenders.get(tenderTypeId) ?? { tenderTypeId, tenderName, sales: 0, tips: 0, paidIn: 0, payouts: 0 };
    if (kind === "paid_in") money.paidIn += amount;
    else if (kind === "payout") money.payouts -= amount;
    else {
      money.sales += amount - Number(tip);
      money.tips += Number(tip);
    }
    tenders.set(tenderTypeId, money);
  }
  return [...tenders.values()];
};

const soldByCategory = (lines: readonly SoldRow[]): CategorySold[] => {
  const categories = new Map<string, CategorySold>();
  for (const { categoryId, categoryName, orderStatus, quantity, net } of lines) {
    const none = { quantity: 0, net: 0 };
    const sold = categories.get(categoryId) ?? { categoryId, categoryName, paid: none, open: none };
    const part = orderStatus === "paid" ? "paid" : "open";
    sold[part] = { quantity: sold[part].quantity + quantity, net: sold[part].net + net };
    categories.set(categoryId, sold);
  }
  return [...categories.values()];
};

export const readDailySummarySvc = (
  tx: Tx,
  staff: StaffContext,
  storeId: string,
  date: string,
): Effect.Effect<DailySummary, DbError | NotFound> =>
  Effect.gen(function* () {
    const clock = yield* storeClockOf(tx, staff, storeId);
    const { from, to } = windowAround(date);
    const payments = yield* dbQuery(() => listStorePayments(tx, staff.tenantId, storeId, from, to));
    const lines = yield* dbQuery(() => listStoreSoldLines(tx, staff.tenantId, storeId, from, to));
    return {
      date,
      money: moneyByTender(payments.filter((payment) => dateAt(payment.occurredAt, clock) === date)),
      sold: soldByCategory(lines.filter((line) => dateAt(line.postedAt, clock) === date)),
    };
  });
