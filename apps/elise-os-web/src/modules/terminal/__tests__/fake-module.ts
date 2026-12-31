import type { QueuedCommand, TerminalCopy } from "@repo/contracts";
import { z } from "zod";

import { counterChannel, newOrder, type TerminalModule, type TillOrder, type TillView } from "#/lib/terminal-module";

// -----
// A module only these tests have, built on the POS: it stamps an order. It
// reaches the register through `TerminalModule` alone.
// -----
export const CopyPartSchema = z
  .object({
    stamped: z.array(z.string()),
    closedOrders: z.array(z.custom<TerminalCopy["openOrders"][number]>()).optional(),
  })
  .nullable()
  .default(null);

const StampsSchema = z.object({ count: z.int() });

// -----
// `waiting` counts the paid or void cards at the register, beside an open order.
// -----
const PartSchema = z.object({ stamps: z.int(), lines: z.int(), waiting: z.int().optional() });

const partOf = (order: TillOrder, name: string) => {
  const part = PartSchema.safeParse(order.parts[name]);
  return part.success ? part.data : { stamps: 0, lines: 0 };
};

export const stampsOf = (order: TillOrder, name: string) => partOf(order, name).stamps;

const onPart = (view: TillView, name: string, orderId: string, change: "stamps" | "lines", by: number): TillView => ({
  ...view,
  orders: view.orders.map((order) => {
    if (order.id !== orderId) return order;
    const part = partOf(order, name);
    return { ...order, parts: { ...order.parts, [name]: { ...part, [change]: part[change] + by } } };
  }),
});

const stampedIn = (copy: TerminalCopy, name: string) => {
  const part = CopyPartSchema.safeParse(Object.entries(copy).find(([key]) => key === name)?.[1]);
  return part.success ? (part.data?.stamped ?? []) : [];
};

export const fakeCommand = (name: string) =>
  z.strictObject({
    commandId: z.uuidv7(),
    staffId: z.uuidv7(),
    at: z.iso.datetime({ offset: true }),
    type: z.literal(`${name}.stamp`),
    orderId: z.uuidv7(),
  });

export const fakeOpenCommand = (name: string) =>
  z.strictObject({
    commandId: z.uuidv7(),
    staffId: z.uuidv7(),
    at: z.iso.datetime({ offset: true }),
    type: z.literal(`${name}.open`),
    body: z.strictObject({ id: z.uuidv7(), number: z.string() }),
  });

export const stampOf = (command: QueuedCommand, name: string) => {
  const stamp = fakeCommand(name).safeParse(command);
  return stamp.success ? stamp.data : null;
};

export const fakeModule = (name: string, refusal: string): TerminalModule => ({
  copy: CopyPartSchema,
  commands: [fakeCommand(name), fakeOpenCommand(name)],
  kept: { key: `${name}-stamps`, schema: StampsSchema, initial: { count: 0 } },
  read: (copy, orderId) => {
    const stamps = stampedIn(copy, name).filter((id) => id === orderId).length;
    return stamps === 0 ? null : { stamps, lines: 0 };
  },
  draft: ({ orderIn, orderNumber, kept }, action) => {
    if (action.orderId === undefined) return null;
    if (action.type === `${name}.open`) {
      const command = { type: action.type, body: { id: action.orderId, number: orderNumber } };
      return { label: `Open stamp card ${orderNumber}`, command, opensOrder: true };
    }
    if (action.type !== `${name}.stamp`) return null;
    const order = orderIn(action.orderId);
    const { count } = StampsSchema.parse(kept);
    return {
      label: `Stamp ${order.number}`,
      command: { type: action.type, orderId: order.id },
      kept: { count: count + 1 },
    };
  },
  apply: ({ copy }, view, command) => {
    const opened = fakeOpenCommand(name).safeParse(command);
    if (opened.success) {
      const { id, number } = opened.data.body;
      const order = { ...newOrder(id, number, counterChannel(copy)), customerId: null, externalId: null };
      return { ...view, orders: [...view.orders, order] };
    }
    const stamp = stampOf(command, name);
    return stamp === null ? view : onPart(view, name, stamp.orderId, "stamps", 1);
  },
  lines: { added: (_, view, orderId, lines) => onPart(view, name, orderId, "lines", lines.length) },
  keptOrders: (copy) => {
    const part = CopyPartSchema.safeParse(Object.entries(copy).find(([key]) => key === name)?.[1]);
    return part.success ? (part.data?.closedOrders ?? []) : [];
  },
  stays: (order) => partOf(order, name).stamps > 0,
  settle: (orders) => {
    const waiting = orders.filter((order) => order.closed && partOf(order, name).stamps > 0).length;
    if (waiting === 0) return orders;
    return orders.map((order) =>
      order.closed ? order : { ...order, parts: { ...order.parts, [name]: { ...partOf(order, name), waiting } } },
    );
  },
  externalIdTaken: (order) => (partOf(order, name).stamps > 0 ? `Card ${order.number} already has this number` : null),
  paymentCheck: (order) => (partOf(order, name).stamps > 0 ? null : { code: `${name}_UNSTAMPED`, message: refusal }),
  words: { FAKE_REFUSED: "the stamp was refused" },
});
