import { Effect } from "effect";
import {
  listOrderChargeTakers,
  listOrdersLinkedTo,
  listStoreCaddieFeeLines,
  listStoreOutletLines,
  listStorePassports,
} from "@repo/db";
import { isRoundOver } from "@repo/golf";

import type { CaddieFees, GolfDailyReport, OutletSales } from "@repo/contracts";
import type { StaffContext, Tx } from "@repo/db";

import { type DbError, dbQuery, type NotFound } from "#/lib/effect-runner";
import { dateAt, storeClockOf, windowAround } from "#/lib/store-clock";

type PassportRow = Awaited<ReturnType<typeof listStorePassports>>[number];

type FeeRow = Awaited<ReturnType<typeof listStoreCaddieFeeLines>>[number];

// -----
// By caddie number; fees of a round with no caddie come last.
// -----
const feesByCaddie = (lines: readonly FeeRow[]): CaddieFees[] => {
  const caddies = new Map<string | null, CaddieFees>();
  for (const { caddieId, number, name, net } of lines) {
    const fees = caddies.get(caddieId) ?? { caddieId, number, name, total: 0 };
    caddies.set(caddieId, { ...fees, total: fees.total + net });
  }
  return [...caddies.values()].toSorted(
    (a, b) => Number(a.number === null) - Number(b.number === null) || (a.number ?? "").localeCompare(b.number ?? ""),
  );
};

type OutletRow = Awaited<ReturnType<typeof listStoreOutletLines>>[number];

// -----
// By outlet name; sales of terminals in no outlet come last.
// -----
const salesByOutlet = (lines: readonly OutletRow[]): OutletSales[] => {
  const outlets = new Map<string | null, OutletSales>();
  for (const { outletId, name, net } of lines) {
    const sales = outlets.get(outletId) ?? { outletId, name, total: 0 };
    outlets.set(outletId, { ...sales, total: sales.total + net });
  }
  return [...outlets.values()].toSorted(
    (a, b) => Number(a.name === null) - Number(b.name === null) || (a.name ?? "").localeCompare(b.name ?? ""),
  );
};

// -----
// Each passport's order and every order linked to it, however far down.
// -----
const chainsOf = (tx: Tx, tenantId: StaffContext["tenantId"], rows: readonly PassportRow[]) =>
  Effect.gen(function* () {
    const rootOf = new Map(rows.map((row) => [row.orderId, row.orderId]));
    const open = new Set<string>();
    let next = [...rootOf.keys()];
    while (next.length > 0) {
      const linked = yield* dbQuery(() => listOrdersLinkedTo(tx, tenantId, next));
      for (const { id, linkedOrderId, status } of linked) {
        const root = rootOf.get(linkedOrderId ?? "");
        if (root === undefined) continue;
        rootOf.set(id, root);
        if (status === "open") open.add(root);
      }
      next = linked.map((order) => order.id);
    }
    return { rootOf, open };
  });

// -----
// Check-out is the payment: a passport is checked out by whoever took the last
// charge, once it and its linked orders are paid.
// -----
const passportsOf = (tx: Tx, tenantId: StaffContext["tenantId"], rows: readonly PassportRow[]) =>
  Effect.gen(function* () {
    const { rootOf, open } = yield* chainsOf(tx, tenantId, rows);
    const charges = yield* dbQuery(() => listOrderChargeTakers(tx, tenantId, [...rootOf.keys()]));
    const takers = new Map(charges.map(({ orderId, takenBy }) => [rootOf.get(orderId), takenBy]));
    return rows.map(({ orderId, number, paperSerial, playerName, status, roundState, checkedInBy }) => {
      const out = status === "paid" && !open.has(orderId);
      const checkedOutBy = out ? (takers.get(orderId) ?? null) : null;
      return { orderId, number, paperSerial, playerName, status, roundState, checkedInBy, checkedOutBy };
    });
  });

export const readGolfDailyReportSvc = (
  tx: Tx,
  staff: StaffContext,
  storeId: string,
  date: string,
): Effect.Effect<GolfDailyReport, DbError | NotFound> =>
  Effect.gen(function* () {
    const clock = yield* storeClockOf(tx, staff, storeId);
    const { from, to } = windowAround(date);
    const { tenantId } = staff;
    const rows = yield* dbQuery(() => listStorePassports(tx, tenantId, storeId, from, to));
    const day = rows.filter((row) => dateAt(row.openedAt, clock) === date);
    const passports = yield* passportsOf(tx, tenantId, day);
    const roundsNotEnded = passports.filter(({ roundState }) => !isRoundOver(roundState));
    const fees = yield* dbQuery(() => listStoreCaddieFeeLines(tx, tenantId, storeId, from, to));
    const caddieFees = feesByCaddie(fees.filter((line) => dateAt(line.postedAt, clock) === date));
    const sold = yield* dbQuery(() => listStoreOutletLines(tx, tenantId, storeId, from, to));
    const outletSales = salesByOutlet(sold.filter((line) => dateAt(line.postedAt, clock) === date));
    return { date, passports, roundsNotEnded, caddieFees, outletSales };
  });
