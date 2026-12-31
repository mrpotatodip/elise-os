import type { ModuleSyncCommandSchema, QueuedCommand, TerminalCopy } from "@repo/contracts";
import type { PaymentCheck } from "@repo/pos";
import type { ComponentType, ReactNode } from "react";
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
// What a module's own screen queues its actions with.
// -----
export type ModuleQueue = {
  readonly isPending: boolean;
  readonly mutate: (action: ModuleAction, onSuccess?: () => void) => void;
};

export type StartProps = {
  readonly copy: TerminalCopy;
  readonly queue: ModuleQueue;
  readonly newId: () => string;
  // -----
  // The register's own form for a customer who is not in the list yet.
  // -----
  readonly newCustomer: (onAdded: (partyId: string) => void) => ReactNode;
  // -----
  // Call `onStart` as the action is queued, and `onStarted` once its order is
  // there to show.
  // -----
  readonly onStart: () => void;
  readonly onStarted: (orderId: string) => void;
  readonly onClose: () => void;
};

export type DetailsProps = {
  readonly copy: TerminalCopy;
  readonly order: TillOrder;
  readonly queue: ModuleQueue;
};

// -----
// What the register calls things on an order of the module's.
// -----
export type OrderWords = {
  // -----
  // The module's details show the external ID under its own name.
  // -----
  readonly showsExternalId: boolean;
  readonly noteLabel: string;
  readonly notePrefix: string;
  readonly paid: string;
  readonly voided: string;
};

export type ScreenProps = {
  readonly copy: TerminalCopy;
  readonly orders: readonly TillOrder[];
  readonly queue: ModuleQueue;
};

// -----
// What a module connects to the register (ADR 0036). Every part is optional.
// The screen parts are shown only while the module is on.
// `draft` answers null for another module's action; `apply` is given only the
// commands whose type starts with the module's name. The payment check and the
// line hook are not asked while the module's part of the terminal copy is null.
// -----
export type TerminalModule = {
  // -----
  // Its part of the terminal copy, which is null while the module is off.
  // -----
  readonly copy: z.ZodType;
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
  // -----
  // The register's three slots: start an order, order details and order search.
  // `search` answers what an order is also listed and found by.
  // -----
  readonly start?: { readonly label: string; readonly Panel: ComponentType<StartProps> };
  readonly details?: ComponentType<DetailsProps>;
  readonly orderWords?: (order: TillOrder) => OrderWords | null;
  readonly search?: (order: TillOrder) => string | null;
  // -----
  // A full screen of the module's own, opened from the register.
  // -----
  readonly screen?: { readonly label: string; readonly Screen: ComponentType<ScreenProps> };
  readonly words?: Readonly<Record<string, string>>;
  // -----
  // What the module keeps on the device between actions, such as a number it
  // counts.
  // -----
  readonly kept?: { readonly key: string; readonly schema: z.ZodType<ModuleRecord>; readonly initial: ModuleRecord };
};

export type WebModule = { readonly terminal?: TerminalModule; readonly dashboard?: DashboardModule };

export type WebModules = Readonly<Record<string, WebModule>>;
