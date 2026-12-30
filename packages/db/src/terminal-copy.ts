import { and, asc, eq, inArray } from "drizzle-orm";

import type { Id } from "@repo/core";

import type { Tx } from "./database.ts";
import { withModifiers } from "./orders.ts";
import {
  parties,
  partyCustomers,
  posCategories,
  posModifierChoices,
  posModifierGroups,
  posOrderGroups,
  posOrderLines,
  posOrders,
  posProductModifierGroups,
  posProducts,
  posSkus,
  posTaxClasses,
} from "./schema/index.ts";

export async function listOpenOrders(tx: Tx, tenantId: Id<"Tenant">, storeId: Id<"Store">) {
  const orders = await tx
    .select()
    .from(posOrders)
    .where(and(eq(posOrders.tenantId, tenantId), eq(posOrders.storeId, storeId), eq(posOrders.status, "open")))
    .orderBy(asc(posOrders.openedAt), asc(posOrders.id));
  return withLines(tx, tenantId, orders);
}

export async function withLines(tx: Tx, tenantId: Id<"Tenant">, orders: (typeof posOrders.$inferSelect)[]) {
  if (orders.length === 0) return [];
  const lines = await tx
    .select()
    .from(posOrderLines)
    .where(
      and(
        eq(posOrderLines.tenantId, tenantId),
        inArray(
          posOrderLines.orderId,
          orders.map((order) => order.id),
        ),
      ),
    )
    .orderBy(asc(posOrderLines.postedAt), asc(posOrderLines.id));
  const priced = await withModifiers(tx, tenantId, lines);
  return orders.map((order) => ({ order, lines: priced.filter((line) => line.orderId === order.id) }));
}

export function listOrderGroups(tx: Tx, tenantId: Id<"Tenant">, groupIds: readonly string[]) {
  if (groupIds.length === 0) return Promise.resolve([]);
  return tx
    .select({ id: posOrderGroups.id, name: posOrderGroups.name, organiserId: posOrderGroups.organiserId })
    .from(posOrderGroups)
    .where(and(eq(posOrderGroups.tenantId, tenantId), inArray(posOrderGroups.id, [...groupIds])))
    .orderBy(asc(posOrderGroups.name), asc(posOrderGroups.id));
}

// -----
// Only what a till needs to pick a customer and price for them, so a lost
// tablet holds no ID number, address or contact.
// -----
export function listCopyCustomers(tx: Tx, tenantId: Id<"Tenant">) {
  return tx
    .select({
      id: parties.id,
      name: parties.displayName,
      kind: parties.kind,
      customerGroupId: partyCustomers.customerGroupId,
    })
    .from(partyCustomers)
    .innerJoin(parties, and(eq(parties.tenantId, partyCustomers.tenantId), eq(parties.id, partyCustomers.partyId)))
    .where(and(eq(partyCustomers.tenantId, tenantId), eq(parties.archived, false)))
    .orderBy(asc(parties.displayName), asc(parties.id));
}

// -----
// Archived products and SKUs stay in, because a line of an open order may still
// name one. A choice or offer that was taken back is left out.
// -----
export async function loadCatalogue(tx: Tx, tenantId: Id<"Tenant">) {
  const categories = await tx
    .select({ id: posCategories.id, name: posCategories.name })
    .from(posCategories)
    .where(eq(posCategories.tenantId, tenantId))
    .orderBy(asc(posCategories.name));
  const taxClasses = await tx
    .select({ id: posTaxClasses.id, key: posTaxClasses.key, name: posTaxClasses.name })
    .from(posTaxClasses)
    .where(eq(posTaxClasses.tenantId, tenantId))
    .orderBy(asc(posTaxClasses.key));
  const products = await tx
    .select({
      id: posProducts.id,
      categoryId: posProducts.categoryId,
      name: posProducts.name,
      archived: posProducts.archived,
    })
    .from(posProducts)
    .where(eq(posProducts.tenantId, tenantId))
    .orderBy(asc(posProducts.name), asc(posProducts.id));
  const skus = await tx
    .select({
      id: posSkus.id,
      productId: posSkus.productId,
      code: posSkus.code,
      variant: posSkus.variant,
      barcode: posSkus.barcode,
      taxClassId: posSkus.taxClassId,
      discountable: posSkus.discountable,
      soldAlone: posSkus.soldAlone,
      openPrice: posSkus.openPrice,
      customerRule: posSkus.customerRule,
      archived: posSkus.archived,
    })
    .from(posSkus)
    .where(eq(posSkus.tenantId, tenantId))
    .orderBy(asc(posSkus.code));
  const groups = await tx
    .select({
      id: posModifierGroups.id,
      name: posModifierGroups.name,
      required: posModifierGroups.required,
      minPicks: posModifierGroups.minPicks,
      maxPicks: posModifierGroups.maxPicks,
    })
    .from(posModifierGroups)
    .where(and(eq(posModifierGroups.tenantId, tenantId), eq(posModifierGroups.archived, false)))
    .orderBy(asc(posModifierGroups.name), asc(posModifierGroups.id));
  const choices = await tx
    .select({ id: posModifierChoices.id, groupId: posModifierChoices.modifierGroupId, skuId: posModifierChoices.skuId })
    .from(posModifierChoices)
    .where(and(eq(posModifierChoices.tenantId, tenantId), eq(posModifierChoices.archived, false)))
    .orderBy(asc(posModifierChoices.position));
  const offers = await tx
    .select({ productId: posProductModifierGroups.productId, groupId: posProductModifierGroups.modifierGroupId })
    .from(posProductModifierGroups)
    .where(and(eq(posProductModifierGroups.tenantId, tenantId), eq(posProductModifierGroups.archived, false)))
    .orderBy(asc(posProductModifierGroups.position), asc(posProductModifierGroups.modifierGroupId));

  const offered = new Set(groups.map((group) => group.id));
  return {
    categories,
    taxClasses,
    products: products.map((product) => ({
      ...product,
      modifierGroupIds: offers
        .filter((offer) => offer.productId === product.id && offered.has(offer.groupId))
        .map((offer) => offer.groupId),
    })),
    skus,
    modifierGroups: groups.map((group) => ({
      ...group,
      choices: choices.filter((choice) => choice.groupId === group.id).map(({ id, skuId }) => ({ id, skuId })),
    })),
  };
}
