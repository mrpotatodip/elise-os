import type { ModuleSyncCommandSchema, QueuedCommand, TerminalCopy } from "@repo/contracts";
import type { PaymentCheck } from "@repo/pos";
import { z } from "zod";

import type { DashboardModule } from "#/lib/dashboard-module";
import type { WiredOrderParts } from "#/wiring";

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

// -----
// What a module keeps about an order is under its name. It reads its own with
// its own type or schema.
// -----
export const ModuleRecordSchema = z.looseObject({});

export type ModuleRecord = z.infer<typeof ModuleRecordSchema>;

export type OrderParts = WiredOrderParts & Readonly<Record<string, ModuleRecord | undefined>>;

export type TillOrder = {
  readonly id: string;
  readonly number: string;
  readonly customerId: string | null;
  readonly externalId: string | null;
  readonly channelId: string | null;
  readonly version: number;
  readonly paid: number;
  readonly lines: readonly TillLine[];
  readonly parts: OrderParts;
  readonly linkedOrderId: string | null;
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

export class TillRefusal extends Error {
  constructor(message: string) {
    super(message);
    this.name = "TillRefusal";
  }
}

export const onOrder = (view: TillView, orderId: string, change: (order: TillOrder) => TillOrder): TillView => ({
  ...view,
  orders: view.orders.map((order) => (order.id === orderId ? change(order) : order)),
});

export const withLines = (view: TillView, orderId: string, lines: readonly TillLine[]) =>
  onOrder(view, orderId, (order) => ({ ...order, version: order.version + 1, lines: [...order.lines, ...lines] }));

export const counterChannel = (copy: TerminalCopy) =>
  copy.catalogue.channels.find((channel) => channel.key === "counter")?.id ?? null;

export const newOrder = (
  id: string,
  number: string,
  channelId: string | null,
): Omit<TillOrder, "customerId" | "externalId"> => ({
  id,
  number,
  channelId,
  version: 1,
  paid: 0,
  lines: [],
  parts: {},
  linkedOrderId: null,
  closed: false,
  voided: false,
});

type Price = { readonly standardPrice: number; readonly unitPrice: number; readonly priceRowId: string };

// -----
// An action a module's own screen asks for. Its `type` says which module's.
// -----
export type ModuleAction = { readonly type: string; readonly orderId?: string };

export type DraftContext = {
  readonly copy: TerminalCopy;
  readonly view: TillView;
  readonly staffId: string;
  readonly terminalCode: string;
  readonly at: number;
  readonly newId: () => string;
  // -----
  // The number an order opened by this action takes.
  // -----
  readonly orderNumber: string;
  readonly kept: ModuleRecord | undefined;
  readonly orderIn: (orderId: string) => TillOrder;
  readonly price: (order: TillOrder, skuId: string) => Price | null;
  // -----
  // The external ID as it is stored, refused when another order here has it.
  // -----
  readonly externalId: (typed: string, orderId: string) => string | null;
};

export type Drafted = {
  readonly label: string;
  readonly command: Readonly<{ type: string }>;
  readonly opensOrder?: boolean;
  readonly kept?: ModuleRecord;
};

export type ApplyContext = {
  readonly copy: TerminalCopy;
  // -----
  // The POS's own queued line, which a module's action may sell through.
  // -----
  readonly sell: (view: TillView, orderId: string, lines: readonly TillLine[]) => TillView;
};

// -----
// What a module connects to the register (ADR 0036). Every part is optional.
// `draft` answers null for another module's action; `apply` is given only the
// commands whose type starts with the module's name. The payment check and the
// line hook are not asked while the module's part of the terminal copy is null.
// -----
export type TerminalModule = {
  readonly copy?: z.ZodType;
  readonly commands?: readonly ModuleSyncCommandSchema[];
  readonly draft?: (context: DraftContext, action: ModuleAction) => Drafted | null;
  readonly apply?: (context: ApplyContext, view: TillView, command: QueuedCommand) => TillView;
  // -----
  // Its part of an order in the terminal copy, and the paid and void orders the
  // copy keeps for it.
  // -----
  readonly read?: (copy: TerminalCopy, orderId: string) => ModuleRecord | null;
  readonly keptOrders?: (copy: TerminalCopy) => TerminalCopy["openOrders"];
  // -----
  // Told of lines added to an order (ADR 0037), as the server tells it.
  // -----
  readonly lines?: {
    readonly added: (copy: TerminalCopy, view: TillView, orderId: string, lines: readonly TillLine[]) => TillView;
  };
  // -----
  // Whether a paid or void order stays at the register.
  // -----
  readonly stays?: (order: TillOrder) => boolean;
  readonly settle?: (orders: readonly TillOrder[]) => readonly TillOrder[];
  readonly paymentCheck?: PaymentCheck<TillOrder>;
  // -----
  // What to say when another order already has an external ID.
  // -----
  readonly externalIdTaken?: (order: TillOrder) => string | null;
  readonly words?: Readonly<Record<string, string>>;
  // -----
  // What the module keeps on the device between actions, such as a number it
  // counts.
  // -----
  readonly kept?: { readonly key: string; readonly schema: z.ZodType<ModuleRecord>; readonly initial: ModuleRecord };
};

export type WebModule = { readonly terminal?: TerminalModule; readonly dashboard?: DashboardModule };

export type WebModules = Readonly<Record<string, WebModule>>;
