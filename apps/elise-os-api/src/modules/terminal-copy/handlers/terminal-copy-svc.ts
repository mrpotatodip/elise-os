import { Effect } from "effect";
import {
  findLastClosedShift,
  findOpenShift,
  findStore,
  listChannels,
  listCopyCustomers,
  listCustomerGroups,
  listOpenOrders,
  listOrderGroups,
  listStoreVerifiers,
  listTenderTypes,
  loadCatalogue,
  loadPriceData,
  sumChargesByOrder,
} from "@repo/db";

import type { PosTerminalCopy } from "@repo/contracts";
import type { TerminalRef, Tx } from "@repo/db";
import type { PriceData } from "@repo/pos";

import type { ApiModule } from "#/lib/api-module";
import { type DbError, dbQuery, NotFound } from "#/lib/effect-runner";
import { toOrder } from "#/lib/order-reads";
import { onModules } from "#/lib/require-module";
import { toClosedShift, toOpenShift } from "#/lib/shift-reads";

// -----
// Only the lists that can ever price a sale at this store, and their rows.
// -----
const pricesAt = (data: PriceData, { storeId }: TerminalRef): PosTerminalCopy["prices"] => {
  const lists = data.lists.filter((list) => list.active && (list.storeIds === null || list.storeIds.includes(storeId)));
  const applying = new Set(lists.map((list) => list.id));
  return {
    version: data.version,
    lists: lists.map(({ active: _active, archived: _archived, createdAt, days, storeIds, ...list }) => ({
      ...list,
      days: [...days],
      storeIds: storeIds === null ? null : [...storeIds],
      createdAt: new Date(createdAt).toISOString(),
    })),
    rows: data.rows.filter((row) => applying.has(row.priceListId)),
  };
};

// -----
// Each module's part, under its name (ADR 0036), and null while it is off.
// -----
const modulePartsSvc = (modules: readonly ApiModule[], tx: Tx, terminal: TerminalRef) =>
  Effect.gen(function* () {
    const on = yield* onModules(tx, terminal.tenantId);
    const parts = yield* Effect.forEach(
      modules.flatMap(({ manifest: { name }, copy }) => (copy === undefined ? [] : [{ name, copy }])),
      ({ name, copy }) =>
        Effect.map(on.includes(name) ? copy(tx, terminal) : Effect.succeed(null), (part) => [name, part] as const),
    );
    return Object.fromEntries(parts);
  });

export const getTerminalCopySvc = (
  modules: readonly ApiModule[],
  tx: Tx,
  terminal: TerminalRef,
): Effect.Effect<PosTerminalCopy, DbError | NotFound> =>
  Effect.gen(function* () {
    const { tenantId, storeId } = terminal;
    const store = yield* dbQuery(() => findStore(tx, tenantId, [storeId], storeId));
    if (store === null) return yield* new NotFound();
    // -----
    // The price data version is read first, so the copy is never older than the
    // version it claims.
    // -----
    const prices = yield* dbQuery(() => loadPriceData(tx, tenantId, storeId));
    const catalogue = yield* dbQuery(() => loadCatalogue(tx, tenantId));
    const channels = yield* dbQuery(() => listChannels(tx, tenantId));
    const bundles = [...prices.bundles.values()].map((bundle) => ({
      ...bundle,
      components: [...bundle.components],
    }));
    const open = yield* dbQuery(() => listOpenOrders(tx, tenantId, storeId));
    const groupIds = open.flatMap(({ order }) => (order.orderGroupId === null ? [] : [order.orderGroupId]));
    const orderGroups = yield* dbQuery(() => listOrderGroups(tx, tenantId, [...new Set(groupIds)]));
    const paid = yield* dbQuery(() =>
      sumChargesByOrder(
        tx,
        tenantId,
        open.map(({ order }) => order.id),
      ),
    );
    const tenderTypes = yield* dbQuery(() => listTenderTypes(tx, tenantId));
    const shift = yield* dbQuery(() => findOpenShift(tx, tenantId, terminal.id));
    const closed = yield* dbQuery(() => findLastClosedShift(tx, tenantId, terminal.id));
    const customerGroups = yield* dbQuery(() => listCustomerGroups(tx, tenantId));
    const defaultGroupId = customerGroups.find((group) => group.isDefault)?.id ?? null;
    const customers = yield* dbQuery(() => listCopyCustomers(tx, tenantId));
    const staff = yield* dbQuery(() => listStoreVerifiers(tx, tenantId, storeId));
    const parts = yield* modulePartsSvc(modules, tx, terminal);
    return {
      ...parts,
      customerGroups,
      customers: customers.map((customer) => ({
        ...customer,
        customerGroupId: customer.customerGroupId ?? defaultGroupId,
      })),
      staff,
      store,
      catalogue: { ...catalogue, channels, bundles },
      prices: pricesAt(prices, terminal),
      openOrders: open.map(({ order, lines }) => ({ ...toOrder(order, lines), paid: paid.get(order.id) ?? 0 })),
      tenderTypes,
      orderGroups,
      openShift: shift === null ? null : toOpenShift(shift),
      lastClosedShift: closed === null || closed.close === null ? null : toClosedShift(closed, closed.close),
    };
  });
