import { and, asc, eq, inArray, sql } from "drizzle-orm";

import type { Id } from "@repo/core";

import { defaultCustomerGroup } from "./customer-groups.ts";
import type { Tx } from "./database.ts";
import {
  parties,
  partyCustomers,
  posChannels,
  posModifierChoices,
  posModifierGroups,
  posProductModifierGroups,
  posOrderLineModifiers,
  posOrderGroups,
  posOrderLines,
  posOrders,
} from "./schema/index.ts";

type Owned<Table extends { $inferInsert: object }> = Omit<Table["$inferInsert"], "tenantId">;

export type NewOrder = Omit<
  Owned<typeof posOrders>,
  "status" | "version" | "voidReason" | "voidedBy" | "voidedAt" | "externalIdHeld"
>;

export async function findCounterChannel(tx: Tx, tenantId: Id<"Tenant">) {
  const [channel] = await tx
    .select({ id: posChannels.id })
    .from(posChannels)
    .where(and(eq(posChannels.tenantId, tenantId), eq(posChannels.key, "counter")));
  return channel?.id ?? null;
}

// -----
// An ID already used is left alone, so a resent open writes nothing.
// -----
export async function insertOrder(tx: Tx, tenantId: Id<"Tenant">, order: NewOrder): Promise<void> {
  await tx
    .insert(posOrders)
    .values({ tenantId, ...order })
    .onConflictDoNothing({ target: [posOrders.tenantId, posOrders.id] });
}

const orderOfStore = (tenantId: Id<"Tenant">, storeId: Id<"Store">, orderId: string) =>
  and(eq(posOrders.tenantId, tenantId), eq(posOrders.storeId, storeId), eq(posOrders.id, orderId));

export async function findOrder(tx: Tx, tenantId: Id<"Tenant">, storeId: Id<"Store">, orderId: string) {
  const [order] = await tx
    .select()
    .from(posOrders)
    .where(orderOfStore(tenantId, storeId, orderId));
  return order ?? null;
}

// -----
// The row stays locked until the request's transaction ends, so two lines sent
// at once are added one after the other.
// -----
export async function lockOrder(tx: Tx, tenantId: Id<"Tenant">, storeId: Id<"Store">, orderId: string) {
  const [order] = await tx
    .select()
    .from(posOrders)
    .where(orderOfStore(tenantId, storeId, orderId))
    .for("update");
  return order ?? null;
}

export async function addOrderVersion(tx: Tx, tenantId: Id<"Tenant">, orderId: string): Promise<void> {
  await tx
    .update(posOrders)
    .set({ version: sql`${posOrders.version} + 1` })
    .where(and(eq(posOrders.tenantId, tenantId), eq(posOrders.id, orderId)));
}

// -----
// `held` keeps the value taken after the order closes, until the module that set
// it releases it (ADR 0031).
// -----
export async function setExternalId(
  tx: Tx,
  tenantId: Id<"Tenant">,
  orderId: string,
  externalId: string | null,
  held: boolean,
): Promise<void> {
  await tx
    .update(posOrders)
    .set({ externalId, externalIdHeld: held })
    .where(and(eq(posOrders.tenantId, tenantId), eq(posOrders.id, orderId)));
}

export async function releaseExternalId(tx: Tx, tenantId: Id<"Tenant">, orderId: string): Promise<void> {
  await tx
    .update(posOrders)
    .set({ externalIdHeld: false })
    .where(and(eq(posOrders.tenantId, tenantId), eq(posOrders.id, orderId)));
}

export async function advanceOrder(
  tx: Tx,
  tenantId: Id<"Tenant">,
  orderId: string,
  status: "open" | "paid",
): Promise<void> {
  await tx
    .update(posOrders)
    .set({ status, version: sql`${posOrders.version} + 1` })
    .where(and(eq(posOrders.tenantId, tenantId), eq(posOrders.id, orderId)));
}

export type NewOrderLine = Omit<Owned<typeof posOrderLines>, "status" | "voidReason" | "voidedBy" | "voidedAt">;

type LineChange = Partial<
  Pick<Owned<typeof posOrderLines>, "orderId" | "quantity" | "net" | "status" | "voidReason" | "voidedBy" | "voidedAt">
>;

export async function changeOrderLine(
  tx: Tx,
  tenantId: Id<"Tenant">,
  lineId: string,
  change: LineChange,
): Promise<void> {
  await tx
    .update(posOrderLines)
    .set(change)
    .where(and(eq(posOrderLines.tenantId, tenantId), eq(posOrderLines.id, lineId)));
}

export async function setOrderVoid(
  tx: Tx,
  tenantId: Id<"Tenant">,
  orderId: string,
  voided: { readonly voidReason: string; readonly voidedBy: Id<"Staff">; readonly voidedAt: Date },
): Promise<void> {
  await tx
    .update(posOrders)
    .set({ status: "void", ...voided })
    .where(and(eq(posOrders.tenantId, tenantId), eq(posOrders.id, orderId)));
}

export async function findLinkedOrders(tx: Tx, tenantId: Id<"Tenant">, orderId: string) {
  return tx
    .select({ id: posOrders.id, status: posOrders.status })
    .from(posOrders)
    .where(and(eq(posOrders.tenantId, tenantId), eq(posOrders.linkedOrderId, orderId)));
}

export type NewLineModifier = Omit<Owned<typeof posOrderLineModifiers>, "lineId" | "position">;

export async function insertOrderLine(
  tx: Tx,
  tenantId: Id<"Tenant">,
  line: NewOrderLine,
  modifiers: readonly NewLineModifier[],
): Promise<void> {
  await tx.insert(posOrderLines).values({ tenantId, ...line });
  if (modifiers.length === 0) return;
  const rows = modifiers.map((modifier, index) => ({ tenantId, ...modifier, lineId: line.id, position: index + 1 }));
  await tx.insert(posOrderLineModifiers).values(rows);
}

export async function insertBundleLines(tx: Tx, tenantId: Id<"Tenant">, lines: readonly NewOrderLine[]): Promise<void> {
  await tx.insert(posOrderLines).values(lines.map((line) => ({ tenantId, ...line })));
}

// -----
// A bundle line has no modifier choices.
// -----
export function listBundleLines(tx: Tx, tenantId: Id<"Tenant">, bundleId: string) {
  return tx
    .select()
    .from(posOrderLines)
    .where(and(eq(posOrderLines.tenantId, tenantId), eq(posOrderLines.bundleId, bundleId)))
    .orderBy(asc(posOrderLines.id));
}

export async function withModifiers(tx: Tx, tenantId: Id<"Tenant">, lines: (typeof posOrderLines.$inferSelect)[]) {
  if (lines.length === 0) return [];
  const modifiers = await tx
    .select()
    .from(posOrderLineModifiers)
    .where(
      and(
        eq(posOrderLineModifiers.tenantId, tenantId),
        inArray(
          posOrderLineModifiers.lineId,
          lines.map((line) => line.id),
        ),
      ),
    )
    .orderBy(asc(posOrderLineModifiers.position));
  return lines.map((line) => ({ ...line, modifiers: modifiers.filter((modifier) => modifier.lineId === line.id) }));
}

export async function listOrderLines(tx: Tx, tenantId: Id<"Tenant">, orderId: string) {
  const lines = await tx
    .select()
    .from(posOrderLines)
    .where(and(eq(posOrderLines.tenantId, tenantId), eq(posOrderLines.orderId, orderId)))
    .orderBy(asc(posOrderLines.postedAt), asc(posOrderLines.id));
  return withModifiers(tx, tenantId, lines);
}

export async function findOrderLine(tx: Tx, tenantId: Id<"Tenant">, lineId: string) {
  const lines = await tx
    .select()
    .from(posOrderLines)
    .where(and(eq(posOrderLines.tenantId, tenantId), eq(posOrderLines.id, lineId)));
  const [line] = await withModifiers(tx, tenantId, lines);
  return line ?? null;
}

export type NewOrderGroup = Owned<typeof posOrderGroups>;

// -----
// An ID already used is left alone, so a resent group writes nothing.
// -----
export async function insertOrderGroup(tx: Tx, tenantId: Id<"Tenant">, group: NewOrderGroup): Promise<void> {
  await tx
    .insert(posOrderGroups)
    .values({ tenantId, ...group })
    .onConflictDoNothing({ target: [posOrderGroups.tenantId, posOrderGroups.id] });
}

export async function findOrderGroup(tx: Tx, tenantId: Id<"Tenant">, storeId: Id<"Store">, groupId: string) {
  const [group] = await tx
    .select({ id: posOrderGroups.id, name: posOrderGroups.name, organiserId: posOrderGroups.organiserId })
    .from(posOrderGroups)
    .where(
      and(eq(posOrderGroups.tenantId, tenantId), eq(posOrderGroups.storeId, storeId), eq(posOrderGroups.id, groupId)),
    );
  return group ?? null;
}

const offeredBy = (tenantId: Id<"Tenant">, productId: string) =>
  and(
    eq(posProductModifierGroups.tenantId, tenantId),
    eq(posProductModifierGroups.productId, productId),
    eq(posProductModifierGroups.archived, false),
    eq(posModifierGroups.archived, false),
  );

export async function listOfferedGroups(tx: Tx, tenantId: Id<"Tenant">, productId: string) {
  const groups = await tx
    .select({ id: posModifierGroups.id, minPicks: posModifierGroups.minPicks, maxPicks: posModifierGroups.maxPicks })
    .from(posProductModifierGroups)
    .innerJoin(
      posModifierGroups,
      and(
        eq(posModifierGroups.tenantId, posProductModifierGroups.tenantId),
        eq(posModifierGroups.id, posProductModifierGroups.modifierGroupId),
      ),
    )
    .where(offeredBy(tenantId, productId));
  return groups.map(({ minPicks, maxPicks, id }) => ({ id, minPicks, maxPicks }));
}

export function listModifierChoices(tx: Tx, tenantId: Id<"Tenant">, choiceIds: readonly string[]) {
  if (choiceIds.length === 0) return Promise.resolve([]);
  return tx
    .select({
      id: posModifierChoices.id,
      groupId: posModifierChoices.modifierGroupId,
      skuId: posModifierChoices.skuId,
      archived: posModifierChoices.archived,
    })
    .from(posModifierChoices)
    .where(and(eq(posModifierChoices.tenantId, tenantId), inArray(posModifierChoices.id, [...choiceIds])));
}

export async function findOrderCustomer(tx: Tx, tenantId: Id<"Tenant">, partyId: string) {
  const [customer] = await tx
    .select({ kind: parties.kind, groupId: partyCustomers.customerGroupId })
    .from(partyCustomers)
    .innerJoin(parties, and(eq(parties.tenantId, partyCustomers.tenantId), eq(parties.id, partyCustomers.partyId)))
    .where(and(eq(partyCustomers.tenantId, tenantId), eq(partyCustomers.partyId, partyId)));
  if (customer === undefined) return null;
  return { kind: customer.kind, groupId: customer.groupId ?? (await defaultCustomerGroup(tx, tenantId)) };
}
