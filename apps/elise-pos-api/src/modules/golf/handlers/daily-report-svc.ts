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

type OutletRow = Awaited<ReturnType<typeof listStoreOutletLines>>[number];

const sumByKey = <Row extends { readonly net: number }>(lines: readonly Row[], keyOf: (line: Row) => string | null) => {
  const sums = new Map<string | null, { readonly line: Row; readonly total: number }>();
  for (const line of lines) {
    const sum = sums.get(keyOf(line));
    sums.set(keyOf(line), { line: sum?.line ?? line, total: (sum?.total ?? 0) + line.net });
  }
  return [...sums.values()];
};

const nullsLast = (a: string | null, b: string | null) =>
  Number(a === null) - Number(b === null) || (a ?? "").localeCompare(b ?? "");

const feesByCaddie = (lines: readonly FeeRow[]): CaddieFees[] =>
  sumByKey(lines, (line) => line.caddieId)
    .map(({ line: { caddieId, number, name }, total }) => ({ caddieId, number, name, total }))
    .toSorted((a, b) => nullsLast(a.number, b.number));

const salesByOutlet = (lines: readonly OutletRow[]): OutletSales[] =>
  sumByKey(lines, (line) => line.outletId)
    .map(({ line: { outletId, name }, total }) => ({ outletId, name, total }))
    .toSorted((a, b) => nullsLast(a.name, b.name));

const chainsOf = (tx: Tx, tenantId: StaffContext["tenantId"], rows: readonly PassportRow[]) =>
  Effect.gen(function* () {
    const rootOf = new Map(rows.map((row) => [row.orderId, row.orderId]));
    const rootsStillOpen = new Set<string>();
    let next = [...rootOf.keys()];
    while (next.length > 0) {
      const linked = yield* dbQuery(() => listOrdersLinkedTo(tx, tenantId, next));
      for (const { id, linkedOrderId, status } of linked) {
        const root = rootOf.get(linkedOrderId ?? "");
        if (root === undefined) continue;
        rootOf.set(id, root);
        if (status === "open") rootsStillOpen.add(root);
      }
      next = linked.map((order) => order.id);
    }
    return { rootOf, rootsStillOpen };
  });

// -----
// Check-out is the payment: a passport is checked out by whoever took the last
// charge, once it and its linked orders are paid.
// -----
const passportsOf = (tx: Tx, tenantId: StaffContext["tenantId"], rows: readonly PassportRow[]) =>
  Effect.gen(function* () {
    const { rootOf, rootsStillOpen } = yield* chainsOf(tx, tenantId, rows);
    const charges = yield* dbQuery(() => listOrderChargeTakers(tx, tenantId, [...rootOf.keys()]));
    const takers = new Map(charges.map(({ orderId, takenBy }) => [rootOf.get(orderId), takenBy]));
    return rows.map(({ orderId, number, paperSerial, playerName, status, roundState, checkedInBy }) => {
      const out = status === "paid" && !rootsStillOpen.has(orderId);
      const checkedOutBy = out ? (takers.get(orderId) ?? null) : null;
      return { orderId, number, paperSerial, playerName, status, roundState, checkedInBy, checkedOutBy };
    });
  });

export const readGolfDailyReportSvc = (
  tx: Tx,
  staff: StaffContext,
  { storeId, date }: { readonly storeId: string; readonly date: string },
): Effect.Effect<GolfDailyReport, DbError | NotFound> =>
  Effect.gen(function* () {
    const clock = yield* storeClockOf(tx, staff, storeId);
    const { from, to } = windowAround(date);
    const { tenantId } = staff;
    const days = { storeId, from, to };
    const rows = yield* dbQuery(() => listStorePassports(tx, tenantId, days));
    const day = rows.filter((row) => dateAt(row.openedAt, clock) === date);
    const passports = yield* passportsOf(tx, tenantId, day);
    const roundsNotEnded = passports.filter(({ roundState }) => !isRoundOver(roundState));
    const fees = yield* dbQuery(() => listStoreCaddieFeeLines(tx, tenantId, days));
    const caddieFees = feesByCaddie(fees.filter((line) => dateAt(line.postedAt, clock) === date));
    const sold = yield* dbQuery(() => listStoreOutletLines(tx, tenantId, days));
    const outletSales = salesByOutlet(sold.filter((line) => dateAt(line.postedAt, clock) === date));
    return { date, passports, roundsNotEnded, caddieFees, outletSales };
  });
