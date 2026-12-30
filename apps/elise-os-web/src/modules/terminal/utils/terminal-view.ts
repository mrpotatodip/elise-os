import type { LockerKey, TerminalCopy } from "@repo/contracts";
import { lineNet, orderTotal } from "@repo/pos";

import {
  closedPassportOrders,
  feeLineIds,
  type LockerKeyCommand,
  passportIn,
  queuedLockerKey,
  queuedPassport,
  staysWhenClosed,
  type TillPassport,
} from "#/modules/golf";

import type { QueueEntry } from "../schemas/terminal-queue.ts";

export type TillLine = {
  readonly id: string;
  readonly skuId: string;
  readonly quantity: number;
  readonly net: number;
  readonly status: "active" | "void";
  readonly modifierSkuIds: readonly string[];
  readonly note: string | null;
  // -----
  // Added after the order closed, so the server puts it on an unpaid linked
  // order.
  // -----
  readonly afterClose?: boolean;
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
  readonly linkedOrderId: string | null;
  // -----
  // The locker key that blocks payment: this order's, or one of an order it is
  // linked to.
  // -----
  readonly heldKey: LockerKey | null;
  // -----
  // Paid or void, and kept at the register. What is added to a paid one goes on
  // a linked order; a void one takes nothing.
  // -----
  readonly closed: boolean;
  readonly voided: boolean;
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
  orders: [...copy.openOrders, ...closedPassportOrders(copy)].map((order) => ({
    closed: order.status !== "open",
    voided: order.status === "void",
    id: order.id,
    number: order.number,
    customerId: order.customerId,
    externalId: order.externalId,
    channelId: order.channelId,
    version: order.version,
    paid: order.paid,
    linkedOrderId: order.linkedOrderId,
    heldKey: null,
    passport: passportIn(copy, order.id),
    lines: order.lines.map(({ id, skuId, quantity, net, status, note, modifiers }) => ({
      id,
      skuId,
      quantity,
      net,
      status,
      note,
      modifierSkuIds: modifiers.map((modifier) => modifier.skuId),
    })),
  })),
});

const onOrder = (view: TillView, orderId: string, change: (order: TillOrder) => TillOrder): TillView => ({
  ...view,
  orders: view.orders.map((order) => (order.id === orderId ? change(order) : order)),
});

const onPassport = (view: TillView, orderId: string, change: Partial<TillPassport>) =>
  onOrder(view, orderId, (order) => ({
    ...order,
    passport: order.passport === null ? null : { ...order.passport, ...change },
  }));

// -----
// A void passport stays at the register until its round ends, as a paid one does.
// -----
const voidOrderView = (view: TillView, orderId: string): TillView => ({
  ...view,
  orders: view.orders.flatMap((order) => {
    if (order.id !== orderId) return [order];
    return order.passport === null ? [] : [{ ...order, closed: true, voided: true }];
  }),
});

const withLines = (view: TillView, orderId: string, lines: readonly TillLine[]) =>
  onOrder(view, orderId, (order) => ({ ...order, version: order.version + 1, lines: [...order.lines, ...lines] }));

const withLockerKey = (view: TillView, command: LockerKeyCommand) =>
  onOrder(view, command.orderId, (order) => {
    const { passport } = order;
    if (passport === null) return order;
    return { ...order, passport: { ...passport, lockerKey: queuedLockerKey(passport.lockerKey, command) } };
  });

const passportOrderOf = (orders: readonly TillOrder[], orderId: string | null): TillOrder | null => {
  const order = orders.find((each) => each.id === orderId);
  if (order === undefined) return null;
  return order.passport === null ? passportOrderOf(orders, order.linkedOrderId) : order;
};

// -----
// Cancelling voids the round's lines on every order no money was taken for, as
// the server does.
// -----
const voidRoundLines = (view: TillView, orderId: string): TillView => {
  const fees = new Set(view.orders.find((order) => order.id === orderId)?.passport?.roundLineIds);
  const orders = view.orders.map((order) => {
    const unpaid = !order.closed && order.paid === 0;
    const voids = (line: TillLine) =>
      fees.has(line.id) && line.status === "active" && (unpaid || line.afterClose === true);
    if (!order.lines.some(voids)) return order;
    const lines = order.lines.map((line) => (voids(line) ? { ...line, status: "void" as const } : line));
    return { ...order, version: order.version + 1, lines };
  });
  return { ...view, orders };
};

const withSoldLines = (copy: TerminalCopy, view: TillView, orderId: string, lines: readonly TillLine[]) => {
  const afterClose = view.orders.find((order) => order.id === orderId)?.closed === true;
  const added = withLines(
    view,
    orderId,
    lines.map((line) => ({ ...line, afterClose })),
  );
  const round = passportOrderOf(added.orders, orderId);
  if (round === null) return added;
  const before = round.passport?.roundLineIds ?? [];
  const joined = onPassport(added, round.id, { roundLineIds: [...before, ...feeLineIds(copy, lines)] });
  return round.passport?.state === "cancelled" ? voidRoundLines(joined, round.id) : joined;
};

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
    case "order.void":
      return voidOrderView(view, command.orderId);
    case "order.void_line":
      return onOrder(view, command.orderId, (order) => ({
        ...order,
        version: order.version + 1,
        lines: order.lines.map((line) => (line.id === command.lineId ? { ...line, status: "void" } : line)),
      }));
    case "order.open": {
      const { id, number, customerId, externalId, channelId = counterChannel(copy) } = command.body;
      const order = { id, number, customerId, externalId, channelId, version: 1, paid: 0, lines: [], passport: null };
      const unlinked = { linkedOrderId: null, heldKey: null, closed: false, voided: false };
      return { ...view, orders: [...view.orders, { ...order, ...unlinked }] };
    }
    case "golf.open_passport": {
      const { id, number, playerId: customerId } = command.body;
      const passport = queuedPassport(command);
      const opened = { id, number, customerId, externalId: null, channelId: counterChannel(copy), passport };
      const unlinked = { linkedOrderId: null, heldKey: null, closed: false, voided: false };
      const fresh = { ...opened, version: 1, paid: 0, lines: [], ...unlinked };
      return { ...view, orders: [...view.orders, fresh] };
    }
    case "golf.lend_locker_key":
    case "golf.return_locker_key":
      return withLockerKey(view, command);
    case "golf.lose_locker_key": {
      const { id, skuId, unitPrice } = command.body;
      const net = lineNet(unitPrice, [], 1);
      const line = { id, skuId, quantity: 1, net, status: "active" as const, modifierSkuIds: [], note: null };
      return withLines(withLockerKey(view, command), command.orderId, [line]);
    }
    case "golf.set_round": {
      const { body } = command;
      const holesPlayed = body.state === "partial" ? body.holesPlayed : null;
      const marked = onPassport(view, command.orderId, { state: body.state, holesPlayed });
      return body.state === "cancelled" ? voidRoundLines(marked, command.orderId) : marked;
    }
    case "golf.extend_round":
      return onPassport(view, command.orderId, { holes: command.body.holes });
    case "golf.set_rating":
      return onPassport(view, command.orderId, { rating: command.body.rating });
    case "golf.set_caddie":
      return onPassport(view, command.orderId, { caddieId: command.body.caddieId });
    case "golf.set_bag_tag":
      return onOrder(view, command.orderId, (order) => ({ ...order, externalId: command.body.bagTag }));
    case "order.add_line": {
      const { id, skuId, quantity, unitPrice, modifiers, note = null } = command.body;
      const skus = choiceSkus(copy);
      const net = lineNet(
        unitPrice,
        modifiers.map((modifier) => modifier.unitPrice),
        quantity,
      );
      const modifierSkuIds = modifiers.map((modifier) => skus.get(modifier.choiceId) ?? "");
      const line = { id, skuId, quantity, net, status: "active" as const, modifierSkuIds, note };
      return withSoldLines(copy, view, command.orderId, [line]);
    }
    case "order.sell_bundle": {
      const { note = null } = command.body;
      const lines = command.body.lines.map(({ id, skuId, quantity, net }) => ({
        id,
        skuId,
        quantity,
        net,
        note,
        status: "active" as const,
        modifierSkuIds: [],
      }));
      return withSoldLines(copy, view, command.orderId, lines);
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
      const orders = paying.orders.flatMap((order) => {
        if (!paid.has(order.id) || dueOf(order) > 0) return [order];
        return order.passport === null ? [] : [{ ...order, closed: true }];
      });
      return { ...paying, orders };
    }
    default:
      return view;
  }
};

const linkedKey = (orders: readonly TillOrder[], order: TillOrder): LockerKey | null => {
  const key = order.passport?.lockerKey ?? null;
  if (key?.status === "out") return key;
  const linked = orders.find((each) => each.id === order.linkedOrderId);
  return linked === undefined ? null : linkedKey(orders, linked);
};

// -----
// A closed passport with nothing left to end or take back leaves the register.
// -----
const settled = (view: TillView): TillView => {
  const orders = view.orders.filter(
    ({ closed, passport }) => !closed || (passport !== null && staysWhenClosed(passport)),
  );
  return { ...view, orders: orders.map((order) => ({ ...order, heldKey: linkedKey(orders, order) })) };
};

// -----
// The terminal copy with the actions it does not hold yet replayed on it. A
// refused action changed nothing on the server, so it changes nothing here.
// -----
export const tillView = (copy: TerminalCopy, queue: readonly QueueEntry[]): TillView =>
  settled(
    queue
      .filter((entry) => !entry.inCopy && entry.status !== "refused")
      .reduce((view, entry) => apply(copy, view, entry), fromCopy(copy)),
  );
