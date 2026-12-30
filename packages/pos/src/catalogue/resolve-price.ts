import { businessDateOf, localMomentOf, previousDate, weekdayOf } from "@repo/core";

import type { BusinessDate, Id, LocalMoment, MinorUnits } from "@repo/core";

import type {
  PriceData,
  PriceList,
  PriceRefusal,
  PriceRow,
  ResolvedPrice,
  Sale,
  TimeWindow,
} from "./catalogue-types.ts";

type Dimensions = Pick<PriceRow, "customerGroupId" | "channelId">;

const dimensionKey = (row: Dimensions) => `${row.customerGroupId ?? "*"}|${row.channelId ?? "*"}`;

const specificity = (row: Dimensions) => (row.customerGroupId === null ? 0 : 1) + (row.channelId === null ? 0 : 1);

const rowMatches = (row: Dimensions, sale: Dimensions) =>
  (row.customerGroupId === null || row.customerGroupId === sale.customerGroupId) &&
  (row.channelId === null || row.channelId === sale.channelId);

const crossesMidnight = (window: TimeWindow) => window.end < window.start;

const inWindow = (window: TimeWindow | null, local: LocalMoment) => {
  if (window === null) return true;
  return crossesMidnight(window)
    ? local.time >= window.start || local.time < window.end
    : local.time >= window.start && local.time < window.end;
};

// -----
// A window that crosses midnight belongs to the day it starts, so the part
// after midnight is matched against the day before, unless the store's
// cut-off has already moved the business date back to that day.
// -----
const dayForDays = (list: PriceList, date: BusinessDate, local: LocalMoment) => {
  const window = list.window;
  const afterMidnight = window !== null && crossesMidnight(window) && local.time < window.end;
  return afterMidnight && local.date === date ? previousDate(date) : date;
};

const listMatches = (list: PriceList, sale: Sale, date: BusinessDate, local: LocalMoment, data: PriceData) => {
  if (list.standard) return true;
  if (!list.active || list.archived) return false;
  if (list.storeIds !== null && !list.storeIds.includes(sale.storeId)) return false;
  if (list.validFrom !== null && date < list.validFrom) return false;
  if (list.validTo !== null && date > list.validTo) return false;
  if (!inWindow(list.window, local)) return false;
  const day = dayForDays(list, date, local);
  return list.days.includes(data.holidays.has(day) ? "holiday" : weekdayOf(day));
};

export function rowsInForce(
  listId: Id<"PriceList">,
  skuId: Id<"Sku">,
  date: BusinessDate,
  rows: readonly PriceRow[],
): PriceRow[] {
  const latest = new Map<string, PriceRow>();
  for (const row of rows) {
    if (row.priceListId !== listId || row.skuId !== skuId || row.effectiveFrom > date) continue;
    const key = dimensionKey(row);
    const current = latest.get(key);
    if (current === undefined || row.effectiveFrom > current.effectiveFrom) latest.set(key, row);
  }
  return [...latest.values()];
}

export const bestRow = (
  listId: Id<"PriceList">,
  sale: Pick<Sale, "skuId" | "customerGroupId" | "channelId">,
  date: BusinessDate,
  rows: readonly PriceRow[],
) => {
  const matching = rowsInForce(listId, sale.skuId, date, rows).filter((row) => rowMatches(row, sale));
  const top = Math.max(-1, ...matching.map(specificity));
  const best = matching.filter((row) => specificity(row) === top);
  if (best.length > 1) {
    throw new Error(`Price rows ${best.map((row) => row.id).join(", ")} tie; setup must refuse such rows`);
  }
  return best[0] ?? null;
};

export const standardListOf = (data: PriceData) => {
  const standard = data.lists.find((list) => list.standard);
  if (standard === undefined) throw new Error("A tenant has exactly one standard price list");
  return standard;
};

export function catchAllStandardPrice(skuId: Id<"Sku">, date: BusinessDate, data: PriceData): MinorUnits | null {
  const standard = standardListOf(data);
  const catchAll = rowsInForce(standard.id, skuId, date, data.rows).find((row) => specificity(row) === 0);
  return catchAll?.price ?? null;
}

const newerFirst = (left: PriceList, right: PriceList) =>
  right.priority - left.priority || right.createdAt - left.createdAt || right.id.localeCompare(left.id);

export function resolvePrice(sale: Sale, data: PriceData): ResolvedPrice | PriceRefusal {
  const sku = data.skus.get(sale.skuId);
  if (sku === undefined) return { refused: "unknown_sku", skuId: sale.skuId };
  if (sku.archived) return { refused: "sku_archived", skuId: sale.skuId };
  if (sku.openPrice) return { refused: "open_price_needs_amount", skuId: sale.skuId };

  const date = businessDateOf(sale.at, sale.clock);
  const local = localMomentOf(sale.at, sale.clock.timezone);
  const standard = standardListOf(data);
  const standardRow = bestRow(standard.id, sale, date, data.rows);
  if (catchAllStandardPrice(sale.skuId, date, data) === null || standardRow === null) {
    return { refused: "no_standard_price", skuId: sale.skuId };
  }

  const [chosen] = data.lists
    .filter((list) => listMatches(list, sale, date, local, data))
    .map((list) => ({ list, row: bestRow(list.id, sale, date, data.rows) }))
    .filter((candidate): candidate is { list: PriceList; row: PriceRow } => candidate.row !== null)
    .toSorted((left, right) => newerFirst(left.list, right.list));
  const row = chosen?.row ?? standardRow;

  return {
    unitPrice: row.price,
    priceRowId: row.id,
    priceListId: row.priceListId,
    standardPrice: standardRow.price,
    standardRowId: standardRow.id,
    priceDataVersion: data.version,
  };
}
