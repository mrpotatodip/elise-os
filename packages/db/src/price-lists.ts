import { and, asc, desc, eq, or } from "drizzle-orm";

import { PRICE_DAYS } from "@repo/pos";

import type { Id } from "@repo/core";
import type { PriceList } from "@repo/pos";

import type { Tx } from "./database.ts";
import { toPriceList } from "./price-data.ts";
import {
  partyCustomerGroups,
  posChannels,
  posPriceLists,
  posPriceRows,
  posProducts,
  posSkus,
  posTenderTypes,
} from "./schema/index.ts";
import { insertTenderType } from "./tender-types.ts";

export type PosSetup = {
  readonly standardPriceListId: Id<"PriceList">;
  readonly counterChannelId: Id<"Channel">;
  readonly cashTenderTypeId: Id<"TenderType">;
};

// -----
// Makes only what the tenant lacks, so that a module switched on again keeps
// its old standard list and counter channel.
// -----
export async function insertPosSetup(tx: Tx, tenantId: Id<"Tenant">, setup: PosSetup): Promise<void> {
  const standard = await tx
    .select({ standard: posPriceLists.standard })
    .from(posPriceLists)
    .where(and(eq(posPriceLists.tenantId, tenantId), eq(posPriceLists.standard, true)));
  if (standard.length === 0) {
    await tx.insert(posPriceLists).values({
      tenantId,
      id: setup.standardPriceListId,
      name: "Standard",
      standard: true,
      priority: 0,
      days: [...PRICE_DAYS],
    });
  }
  const counter = await tx
    .select({ key: posChannels.key })
    .from(posChannels)
    .where(and(eq(posChannels.tenantId, tenantId), eq(posChannels.key, "counter")));
  if (counter.length === 0) {
    await tx.insert(posChannels).values({ tenantId, id: setup.counterChannelId, key: "counter", name: "Counter" });
  }
  // -----
  // Without a cash tender the register cannot take a payment. A tender the
  // tenant already keeps under the key is left as it is.
  // -----
  const cash = await tx
    .select({ id: posTenderTypes.id })
    .from(posTenderTypes)
    .where(
      and(eq(posTenderTypes.tenantId, tenantId), or(eq(posTenderTypes.kind, "cash"), eq(posTenderTypes.key, "cash"))),
    );
  if (cash.length === 0) {
    await insertTenderType(tx, tenantId, {
      id: setup.cashTenderTypeId,
      key: "cash",
      name: "Cash",
      kind: "cash",
      opensDrawer: true,
      needsReference: false,
      givesChange: true,
      takesTips: true,
    });
  }
}

const toPriceListView = (row: typeof posPriceLists.$inferSelect) => {
  const { createdAt: _createdAt, days, storeIds, ...list } = toPriceList(row);
  return { ...list, name: row.name, days: [...days], storeIds: storeIds === null ? null : [...storeIds] };
};

export async function listPriceLists(tx: Tx, tenantId: Id<"Tenant">) {
  const rows = await tx
    .select()
    .from(posPriceLists)
    .where(eq(posPriceLists.tenantId, tenantId))
    .orderBy(asc(posPriceLists.priority), asc(posPriceLists.createdAt), asc(posPriceLists.id));
  return rows.map(toPriceListView);
}

// -----
// `null` is a list this tenant does not have. The newest start comes first
// within a SKU.
// -----
export async function listPriceRows(tx: Tx, tenantId: Id<"Tenant">, listId: string) {
  const [list] = await tx
    .select({ id: posPriceLists.id })
    .from(posPriceLists)
    .where(and(eq(posPriceLists.tenantId, tenantId), eq(posPriceLists.id, listId)));
  if (list === undefined) return null;
  return tx
    .select({
      id: posPriceRows.id,
      priceListId: posPriceRows.priceListId,
      skuId: posPriceRows.skuId,
      price: posPriceRows.price,
      effectiveFrom: posPriceRows.effectiveFrom,
      customerGroupId: posPriceRows.customerGroupId,
      channelId: posPriceRows.channelId,
      skuCode: posSkus.code,
      variant: posSkus.variant,
      productName: posProducts.name,
    })
    .from(posPriceRows)
    .innerJoin(posSkus, and(eq(posSkus.tenantId, posPriceRows.tenantId), eq(posSkus.id, posPriceRows.skuId)))
    .innerJoin(posProducts, and(eq(posProducts.tenantId, posSkus.tenantId), eq(posProducts.id, posSkus.productId)))
    .where(and(eq(posPriceRows.tenantId, tenantId), eq(posPriceRows.priceListId, listId)))
    .orderBy(asc(posProducts.name), asc(posSkus.code), desc(posPriceRows.effectiveFrom), asc(posPriceRows.id));
}

export async function hasPriceDimensions(
  tx: Tx,
  tenantId: Id<"Tenant">,
  customerGroupId: Id<"CustomerGroup"> | null,
  channelId: Id<"Channel"> | null,
): Promise<boolean> {
  if (customerGroupId !== null) {
    const found = await tx
      .select({ id: partyCustomerGroups.id })
      .from(partyCustomerGroups)
      .where(and(eq(partyCustomerGroups.tenantId, tenantId), eq(partyCustomerGroups.id, customerGroupId)));
    if (found.length === 0) return false;
  }
  if (channelId === null) return true;
  const found = await tx
    .select({ id: posChannels.id })
    .from(posChannels)
    .where(and(eq(posChannels.tenantId, tenantId), eq(posChannels.id, channelId)));
  return found.length > 0;
}

export function listChannels(tx: Tx, tenantId: Id<"Tenant">) {
  return tx
    .select({ id: posChannels.id, key: posChannels.key, name: posChannels.name })
    .from(posChannels)
    .where(eq(posChannels.tenantId, tenantId))
    .orderBy(asc(posChannels.key));
}

export async function insertChannel(
  tx: Tx,
  tenantId: Id<"Tenant">,
  channel: Omit<typeof posChannels.$inferInsert, "tenantId">,
): Promise<void> {
  await tx.insert(posChannels).values({ tenantId, ...channel });
}

type Changes<Fields> = { readonly [Field in keyof Fields]?: Fields[Field] | undefined };

export type PriceListChange = Changes<Omit<NewPriceList, "id"> & { readonly archived: boolean }>;

export async function updatePriceList(tx: Tx, tenantId: Id<"Tenant">, listId: string, change: PriceListChange) {
  const { window, days, storeIds, ...header } = change;
  const [row] = await tx
    .update(posPriceLists)
    .set({
      ...header,
      days: days && [...days],
      storeIds: storeIds && [...storeIds],
      ...(storeIds === null && { storeIds: null }),
      ...(window !== undefined && { windowStart: window?.start ?? null, windowEnd: window?.end ?? null }),
    })
    .where(and(eq(posPriceLists.tenantId, tenantId), eq(posPriceLists.id, listId)))
    .returning();
  return row === undefined ? null : toPriceListView(row);
}

export type NewPriceList = Pick<PriceList, "id" | "priority" | "active" | "days" | "storeIds"> & {
  readonly name: string;
  readonly window: { readonly start: number; readonly end: number } | null;
  readonly validFrom: string | null;
  readonly validTo: string | null;
};

export async function insertPriceList(tx: Tx, tenantId: Id<"Tenant">, list: NewPriceList) {
  const { window, days, storeIds, ...header } = list;
  const [row] = await tx
    .insert(posPriceLists)
    .values({
      tenantId,
      ...header,
      days: [...days],
      storeIds: storeIds === null ? null : [...storeIds],
      windowStart: window?.start ?? null,
      windowEnd: window?.end ?? null,
    })
    .returning();
  if (row === undefined) throw new Error("The price list insert returned no row");
  return toPriceListView(row);
}
