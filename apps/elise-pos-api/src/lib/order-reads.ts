import { orderTotal } from "@repo/pos";

import type { Order, OrderLine } from "@repo/contracts";
import type { findOrder, listOrderLines } from "@repo/db";

export type OrderRow = NonNullable<Awaited<ReturnType<typeof findOrder>>>;
export type LineRow = Awaited<ReturnType<typeof listOrderLines>>[number];

type LineFields = Omit<LineRow, "tenantId" | "requestedOrderId" | "voidedBy" | "voidedAt" | "modifiers"> & {
  readonly modifiers: readonly Omit<LineRow["modifiers"][number], "tenantId" | "lineId" | "position">[];
};

const bundleOf = ({ bundleId, bundleSkuId, bundleAllOrNothing, bundlePricing }: LineFields): OrderLine["bundle"] =>
  bundleId === null || bundleSkuId === null || bundleAllOrNothing === null || bundlePricing === null
    ? null
    : { id: bundleId, skuId: bundleSkuId, allOrNothing: bundleAllOrNothing, pricing: bundlePricing };

export const toLine = (row: LineFields): OrderLine => ({
  id: row.id,
  orderId: row.orderId,
  status: row.status,
  voidReason: row.voidReason,
  splitFromLineId: row.splitFromLineId,
  skuId: row.skuId,
  quantity: row.quantity,
  modifiers: row.modifiers.map(({ choiceId, skuId, taxClassId, standardPrice, unitPrice, priceRowId }) => ({
    choiceId,
    skuId,
    taxClassId,
    standardPrice,
    unitPrice,
    priceRowId,
  })),
  taxClassId: row.taxClassId,
  standardPrice: row.standardPrice,
  unitPrice: row.unitPrice,
  priceRowId: row.priceRowId,
  priceDataVersion: row.priceDataVersion,
  net: row.net,
  note: row.note,
  serviceTime: row.serviceTime?.toISOString() ?? null,
  postedBy: row.postedBy,
  postedAt: row.postedAt.toISOString(),
  terminalId: row.terminalId,
  bundle: bundleOf(row),
});

export const toOrder = (row: OrderRow, lines: readonly LineRow[]): Order => ({
  id: row.id,
  number: row.number,
  status: row.status,
  version: row.version,
  customerId: row.customerId,
  orderGroupId: row.orderGroupId,
  channelId: row.channelId,
  linkedOrderId: row.linkedOrderId,
  externalId: row.externalId,
  type: row.orderType,
  openedBy: row.openedBy,
  openedAt: row.openedAt.toISOString(),
  total: orderTotal(lines),
  lines: lines.map(toLine),
});
