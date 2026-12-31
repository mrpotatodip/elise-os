import type { QueuedCommand, TerminalCopy } from "@repo/contracts";
import { z } from "zod";

import type { TerminalModule, TillOrder, TillView } from "#/lib/terminal-module";

// -----
// A module only these tests have, built on the POS: it stamps an order. It
// reaches the register through `TerminalModule` alone.
// -----
export const CopyPartSchema = z
  .object({ stamped: z.array(z.string()) })
  .nullable()
  .default(null);

const StampsSchema = z.object({ count: z.int() });

const PartSchema = z.object({ stamps: z.int(), lines: z.int() });

const partOf = (order: TillOrder, name: string) => {
  const part = PartSchema.safeParse(order.parts[name]);
  return part.success ? part.data : { stamps: 0, lines: 0 };
};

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

export const stampOf = (command: QueuedCommand, name: string) => {
  const stamp = fakeCommand(name).safeParse(command);
  return stamp.success ? stamp.data : null;
};

export const fakeModule = (name: string, refusal: string): TerminalModule => ({
  copy: CopyPartSchema,
  commands: [fakeCommand(name)],
  kept: { key: `${name}-stamps`, schema: StampsSchema, initial: { count: 0 } },
  read: (copy, orderId) => {
    const stamps = stampedIn(copy, name).filter((id) => id === orderId).length;
    return stamps === 0 ? null : { stamps, lines: 0 };
  },
  draft: ({ orderIn, kept }, action) => {
    if (action.type !== `${name}.stamp` || action.orderId === undefined) return null;
    const order = orderIn(action.orderId);
    const { count } = StampsSchema.parse(kept);
    return {
      label: `Stamp ${order.number}`,
      command: { type: action.type, orderId: order.id },
      kept: { count: count + 1 },
    };
  },
  apply: (_, view, command) => {
    const stamp = stampOf(command, name);
    return stamp === null ? view : onPart(view, name, stamp.orderId, "stamps", 1);
  },
  lines: { added: (_, view, orderId, lines) => onPart(view, name, orderId, "lines", lines.length) },
  paymentCheck: (order) => (partOf(order, name).stamps > 0 ? null : { code: `${name}_UNSTAMPED`, message: refusal }),
  words: { FAKE_REFUSED: "the stamp was refused" },
});
