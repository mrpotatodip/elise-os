import type { TerminalCopy } from "@repo/contracts";
import { lineNet, orderTotal } from "@repo/pos";

import { type LockerKeyCommand, passportIn, queuedLockerKey, queuedPassport, type TillPassport } from "#/modules/golf";

import type { QueueEntry } from "../schemas/terminal-queue.ts";

export type TillLine = {
  readonly id: string;
  readonly skuId: string;
  readonly quantity: number;
  readonly net: number;
  readonly status: "active" | "void";
  readonly modifierSkuIds: readonly string[];
};

export type TillOrder = {
  readonly id: string;
  readonly number: string;
  readonly customerId: string | null;
  readonly externalId: string | null;
  readonly channelId: string | null;
  readonly version: number;
  readonly paid: number;
  readonly lines: readonly TillLine[];
  readonly passport: TillPassport | null;
};

export type TillView = {
  readonly shiftId: string | null;
  readonly orders: readonly TillOrder[];
  readonly customers: TerminalCopy["customers"];
};

export const totalOf = (order: TillOrder) => orderTotal(order.lines);
export const dueOf = (order: TillOrder) => totalOf(order) - order.paid;

const counterChannel = (copy: TerminalCopy) =>
  copy.catalogue.channels.find((channel) => channel.key === "counter")?.id ?? null;

const choiceSkus = (copy: TerminalCopy) =>
  new Map(copy.catalogue.modifierGroups.flatMap((group) => group.choices.map((choice) => [choice.id, choice.skuId])));

const fromCopy = (copy: TerminalCopy): TillView => ({
  shiftId: copy.openShift?.id ?? null,
  customers: copy.customers,
  orders: copy.openOrders.map((order) => ({
    id: order.id,
    number: order.number,
    customerId: order.customerId,
    externalId: order.externalId,
    channelId: order.channelId,
    version: order.version,
    paid: order.paid,
    passport: passportIn(copy, order.id),
    lines: order.lines.map(({ id, skuId, quantity, net, status, modifiers }) => ({
      id,
      skuId,
      quantity,
      net,
      status,
      modifierSkuIds: modifiers.map((modifier) => modifier.skuId),
    })),
  })),
});

const onOrder = (view: TillView, orderId: string, change: (order: TillOrder) => TillOrder): TillView => ({
  ...view,
  orders: view.orders.map((order) => (order.id === orderId ? change(order) : order)),
});

const withLines = (view: TillView, orderId: string, lines: readonly TillLine[]) =>
  onOrder(view, orderId, (order) => ({ ...order, version: order.version + 1, lines: [...order.lines, ...lines] }));

const withLockerKey = (view: TillView, command: LockerKeyCommand) =>
  onOrder(view, command.orderId, (order) => {
    const { passport } = order;
    if (passport === null) return order;
    return { ...order, passport: { ...passport, lockerKey: queuedLockerKey(passport.lockerKey, command) } };
  });

// -----
// A customer added at the counter has no group of their own, so the tenant
// default prices them (ADR 0014).
// -----
const addedCustomer = (copy: TerminalCopy, id: string, name: string): TerminalCopy["customers"][number] => ({
  id,
  name,
  kind: "person",
  customerGroupId: copy.customerGroups.find((group) => group.isDefault)?.id ?? null,
});

const apply = (copy: TerminalCopy, view: TillView, { command }: QueueEntry): TillView => {
  switch (command.type) {
    case "customer.add": {
      const { partyId, name } = command.body;
      return { ...view, customers: [...view.customers, addedCustomer(copy, partyId, name)] };
    }
    case "shift.open":
      return { ...view, shiftId: command.body.id };
    case "shift.close":
      return view.shiftId === command.shiftId ? { ...view, shiftId: null } : view;
    case "order.open": {
      const { id, number, customerId, externalId, channelId = counterChannel(copy) } = command.body;
      const order = { id, number, customerId, externalId, channelId, version: 1, paid: 0, lines: [], passport: null };
      return { ...view, orders: [...view.orders, order] };
    }
    case "golf.open_passport": {
      const { id, number, playerId: customerId } = command.body;
      const passport = queuedPassport(command);
      const opened = { id, number, customerId, externalId: null, channelId: counterChannel(copy), passport };
      return { ...view, orders: [...view.orders, { ...opened, version: 1, paid: 0, lines: [] }] };
    }
    case "golf.lend_locker_key":
    case "golf.return_locker_key":
      return withLockerKey(view, command);
    case "golf.lose_locker_key": {
      const { id, skuId, unitPrice } = command.body;
      const net = lineNet(unitPrice, [], 1);
      const line = { id, skuId, quantity: 1, net, status: "active" as const, modifierSkuIds: [] };
      return withLines(withLockerKey(view, command), command.orderId, [line]);
    }
    case "order.add_line": {
      const { id, skuId, quantity, unitPrice, modifiers } = command.body;
      const skus = choiceSkus(copy);
      const net = lineNet(
        unitPrice,
        modifiers.map((modifier) => modifier.unitPrice),
        quantity,
      );
      const modifierSkuIds = modifiers.map((modifier) => skus.get(modifier.choiceId) ?? "");
      return withLines(view, command.orderId, [{ id, skuId, quantity, net, status: "active", modifierSkuIds }]);
    }
    case "order.sell_bundle": {
      const lines = command.body.lines.map(({ id, skuId, quantity, net }) => ({
        id,
        skuId,
        quantity,
        net,
        status: "active" as const,
        modifierSkuIds: [],
      }));
      return withLines(view, command.orderId, lines);
    }
    case "payment.record": {
      const { body } = command;
      if (body.kind !== "sale") return view;
      let paying = view;
      for (const { orderId, kind, amount } of body.allocations) {
        if (kind !== "charge") continue;
        paying = onOrder(paying, orderId, (order) => ({
          ...order,
          version: order.version + 1,
          paid: order.paid + amount,
        }));
      }
      const paid = new Set(body.allocations.map((allocation) => allocation.orderId));
      return { ...paying, orders: paying.orders.filter((order) => !paid.has(order.id) || dueOf(order) > 0) };
    }
    default:
      return view;
  }
};

// -----
// The terminal copy with the actions it does not hold yet replayed on it. A
// refused action changed nothing on the server, so it changes nothing here.
// -----
export const tillView = (copy: TerminalCopy, queue: readonly QueueEntry[]): TillView =>
  queue
    .filter((entry) => !entry.inCopy && entry.status !== "refused")
    .reduce((view, entry) => apply(copy, view, entry), fromCopy(copy));
