import type { PosSyncCommand, TerminalCopy } from "@repo/contracts";
import { lineNet, orderTotal, splitLine } from "@repo/pos";

import {
  counterChannel,
  newOrder,
  onOrder,
  type OrderParts,
  type TerminalModule,
  type TillLine,
  type TillOrder,
  type TillView,
  type WebModules,
  withLines,
} from "#/modules/shared";

import type { QueueEntry } from "../schemas/terminal-queue.ts";
import { isPosCommand, modulesOn, terminalModules } from "./terminal-module-set.ts";

export const totalOf = (order: TillOrder) => orderTotal(order.lines);
export const dueOf = (order: TillOrder) => totalOf(order) - order.paid;

const choiceSkus = (copy: TerminalCopy) =>
  new Map(copy.catalogue.modifierGroups.flatMap((group) => group.choices.map((choice) => [choice.id, choice.skuId])));

type Modules = readonly (readonly [string, TerminalModule])[];

const partsOf = (modules: Modules, copy: TerminalCopy, orderId: string): OrderParts =>
  Object.fromEntries(
    modules.flatMap(([name, module]) => {
      const part = module.read?.(copy, orderId) ?? null;
      return part === null ? [] : [[name, part]];
    }),
  );

const registerParts = (modules: Modules, copy: TerminalCopy): OrderParts =>
  Object.fromEntries(
    modules.flatMap(([name, module]) => {
      const part = module.readRegister?.(copy) ?? null;
      return part === null ? [] : [[name, part]];
    }),
  );

const fromCopy = (modules: Modules, copy: TerminalCopy): TillView => ({
  shiftId: copy.openShift?.id ?? null,
  customers: copy.customers,
  parts: registerParts(modules, copy),
  orders: [...copy.openOrders, ...modules.flatMap(([, module]) => module.keptOrders?.(copy) ?? [])].map((order) => ({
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
    parts: partsOf(modules, copy, order.id),
    lines: order.lines.map(({ id, skuId, quantity, net, status, note, modifiers, bundle }) => ({
      id,
      skuId,
      quantity,
      net,
      status,
      note,
      modifierSkuIds: modifiers.map((modifier) => modifier.skuId),
      bundle: bundle === null ? null : { id: bundle.id, skuId: bundle.skuId },
    })),
  })),
});

type Replay = { readonly copy: TerminalCopy; readonly modules: WebModules };

const sell = ({ copy, modules }: Replay, view: TillView, orderId: string, lines: readonly TillLine[]): TillView => {
  const afterClose = view.orders.find((order) => order.id === orderId)?.closed === true;
  const added = withLines(
    view,
    orderId,
    lines.map((line) => ({ ...line, afterClose })),
  );
  return modulesOn(modules, copy).reduce(
    (seen, [, module]) => module.lines?.added(copy, seen, orderId, lines) ?? seen,
    added,
  );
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

type Command<Type> = Extract<PosSyncCommand, { type: Type }>;

// -----
// The share taken off a line follows it on its order, as the server stores it.
// -----
const split = ({ copy, modules }: Replay, view: TillView, command: Command<"order.split_line">): TillView => {
  const { orderId, lineId, body } = command;
  const splitted = onOrder(view, orderId, (order) => ({
    ...order,
    version: order.version + 1,
    lines: order.lines.flatMap((line) => {
      const shares = line.id === lineId ? splitLine(line, body) : null;
      if (shares === null) return [line];
      const [kept, taken] = shares;
      return [
        { ...line, ...kept },
        { ...line, ...taken, id: body.newLineId },
      ];
    }),
  }));
  return modulesOn(modules, copy).reduce(
    (seen, [, module]) => module.lines?.split?.(seen, lineId, body.newLineId) ?? seen,
    splitted,
  );
};

const move = (view: TillView, { orderId, lineId, body }: Command<"order.move_line">): TillView => {
  const line = view.orders.find((order) => order.id === orderId)?.lines.find((each) => each.id === lineId);
  if (line === undefined) return view;
  const from = onOrder(view, orderId, (order) => ({
    ...order,
    version: order.version + 1,
    lines: order.lines.filter((each) => each.id !== lineId),
  }));
  return withLines(from, body.toOrderId, [line]);
};

const applyPos = (replay: Replay, view: TillView, command: PosSyncCommand): TillView => {
  const { copy } = replay;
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
      return onOrder(view, command.orderId, (order) => ({ ...order, closed: true, voided: true }));
    case "order.void_line":
      return onOrder(view, command.orderId, (order) => ({
        ...order,
        version: order.version + 1,
        lines: order.lines.map((line) => (line.id === command.lineId ? { ...line, status: "void" } : line)),
      }));
    case "order.split_line":
      return split(replay, view, command);
    case "order.move_line":
      return move(view, command);
    case "order.open": {
      const { id, number, customerId, externalId, channelId = counterChannel(copy) } = command.body;
      const order = { ...newOrder(id, number, channelId), customerId, externalId };
      return { ...view, orders: [...view.orders, order] };
    }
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
      return sell(replay, view, command.orderId, [line]);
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
        bundle: { id: command.body.id, skuId: command.body.skuId },
      }));
      return sell(replay, view, command.orderId, lines);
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
      const orders = paying.orders.map((order) =>
        paid.has(order.id) && dueOf(order) <= 0 ? { ...order, closed: true } : order,
      );
      return { ...paying, orders };
    }
    default:
      return view;
  }
};

const apply = (replay: Replay, view: TillView, { command }: QueueEntry): TillView => {
  if (isPosCommand(command)) return applyPos(replay, view, command);
  const [, module] = terminalModules(replay.modules).find(([name]) => command.type.startsWith(`${name}.`)) ?? [];
  const context = {
    copy: replay.copy,
    sell: (seen: TillView, orderId: string, lines: readonly TillLine[]) => sell(replay, seen, orderId, lines),
  };
  return module?.apply?.(context, view, command) ?? view;
};

// -----
// A paid or void order no module keeps leaves the register.
// -----
const settled = (modules: Modules, view: TillView): TillView => {
  const kept = view.orders.filter((order) => !order.closed || modules.some(([, module]) => module.stays?.(order)));
  const orders = modules.reduce<readonly TillOrder[]>((found, [, module]) => module.settle?.(found) ?? found, kept);
  return { ...view, orders };
};

// -----
// The terminal copy with the actions it does not hold yet replayed on it. A
// refused action changed nothing on the server, so it changes nothing here.
// -----
const replayed = (copy: TerminalCopy, queue: readonly QueueEntry[], modules: WebModules): TillView => {
  const replay = { copy, modules };
  return queue
    .filter((entry) => !entry.inCopy && entry.status !== "refused")
    .reduce((view, entry) => apply(replay, view, entry), fromCopy(terminalModules(modules), copy));
};

export const tillView = (copy: TerminalCopy, queue: readonly QueueEntry[], modules: WebModules): TillView =>
  settled(terminalModules(modules), replayed(copy, queue, modules));

// -----
// The first question a module has before the item is added: asked of the SKUs of
// its lines, which for a bundle are its parts.
// -----
export const addQuestion = (
  { copy, queue, modules }: { copy: TerminalCopy; queue: readonly QueueEntry[]; modules: WebModules },
  orderId: string,
  skuId: string,
) => {
  const bundle = copy.catalogue.bundles.find((each) => each.skuId === skuId);
  const skuIds = bundle === undefined ? [skuId] : bundle.components.map((part) => part.skuId);
  const context = { copy, view: replayed(copy, queue, modules) };
  return (
    modulesOn(modules, copy)
      .map(([, module]) => module.addQuestion?.(context, orderId, skuIds) ?? null)
      .find((question) => question !== null) ?? null
  );
};
