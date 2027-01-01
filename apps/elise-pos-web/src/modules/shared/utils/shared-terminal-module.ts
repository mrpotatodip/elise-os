import type { ModuleSyncCommandValidator, QueuedCommand, TerminalCopy } from "@repo/contracts";
import type { PaymentCheck } from "@repo/pos";
import type { ComponentType, ReactNode } from "react";
import { z } from "zod";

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
  // -----
  // The bundle sale a line is a part of (ADR 0017).
  // -----
  readonly bundle?: { readonly id: string; readonly skuId: string } | null;
};

// -----
// What a module keeps about an order is under its name. It reads its own with
// its own type or schema.
// -----
export const ModuleRecordSchema = z.looseObject({});

export type ModuleRecord = z.infer<typeof ModuleRecordSchema>;

export type OrderParts = Readonly<Record<string, ModuleRecord | undefined>>;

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
  // -----
  // What a module keeps that belongs to no order, under its name.
  // -----
  readonly parts: OrderParts;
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

// -----
// An action the register refused to queue, and why.
// -----
export type QueueProblem = { readonly action: string; readonly message: string };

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
  readonly problem: QueueProblem | null;
  readonly clearProblem: () => void;
  readonly mutate: (action: ModuleAction, onSuccess?: () => void) => void;
};

// -----
// What the register calls things on an order of the module's.
// -----
export type OrderWords = {
  // -----
  // Tags an order's card, so the module's orders are told from the others.
  // -----
  readonly cardLabel?: string;
  // -----
  // The module's summary shows the external ID under its own name.
  // -----
  readonly showsExternalId: boolean;
  // -----
  // What `search` answers is too long for an order's card: found by, not shown.
  // -----
  readonly hidesSearch?: boolean;
  readonly noteLabel: string;
  readonly notePrefix: string;
  readonly paid: string;
  readonly voided: string;
};

export type ScreenProps = {
  readonly copy: TerminalCopy;
  readonly orders: readonly TillOrder[];
  readonly parts: OrderParts;
  readonly queue: ModuleQueue;
  readonly newId: () => string;
  // -----
  // The register's own form for a customer who is not in the list yet.
  // -----
  readonly newCustomer: (onAdded: (partyId: string) => void) => ReactNode;
  // -----
  // The order the screen was opened on, or null from the register's top bar.
  // -----
  readonly orderId: string | null;
  // -----
  // What a SKU is called and costs on an order, such as "Towel 350.00", or null
  // when the till cannot price it.
  // -----
  readonly charge: (orderId: string, skuId: string) => string | null;
  // -----
  // Goes back to selling, on this order.
  // -----
  readonly onOpenOrder: (orderId: string) => void;
};

// -----
// `view` still holds the paid and void orders the register has dropped.
// -----
export type QuestionContext = { readonly copy: TerminalCopy; readonly view: TillView };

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
  readonly commands?: readonly ModuleSyncCommandValidator[];
  readonly draft?: (context: DraftContext, action: ModuleAction) => Drafted | null;
  readonly apply?: (context: ApplyContext, view: TillView, command: QueuedCommand) => TillView;
  // -----
  // Its part of an order in the terminal copy, and the paid and void orders the
  // copy keeps for it.
  // -----
  readonly read?: (copy: TerminalCopy, orderId: string) => ModuleRecord | null;
  // -----
  // Its part of the register that belongs to no order.
  // -----
  readonly readRegister?: (copy: TerminalCopy) => ModuleRecord | null;
  readonly keptOrders?: (copy: TerminalCopy) => TerminalCopy["openOrders"];
  // -----
  // Told of lines added to an order (ADR 0037), as the server tells it.
  // -----
  readonly lines?: {
    readonly added: (copy: TerminalCopy, view: TillView, orderId: string, lines: readonly TillLine[]) => TillView;
    readonly split?: (view: TillView, fromLineId: string, toLineId: string) => TillView;
  };
  // -----
  // A question for the cashier before an item is added to an order, or null.
  // `skuIds` are the SKUs of the lines it adds (ADR 0044).
  // -----
  readonly addQuestion?: (context: QuestionContext, orderId: string, skuIds: readonly string[]) => string | null;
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
  // The register shows only text of a module's on its own screen. `summary`
  // answers a short read-only text about an order of the module's, a line or two,
  // and `search` what an order is also listed and found by.
  // -----
  readonly summary?: (order: TillOrder) => string | null;
  readonly orderWords?: (order: TillOrder) => OrderWords | null;
  readonly search?: (order: TillOrder) => string | null;
  // -----
  // A full screen of the module's own, one tap from selling. The module's forms
  // are here, those that start an order included.
  // -----
  readonly screen?: { readonly label: string; readonly Screen: ComponentType<ScreenProps> };
  readonly words?: Readonly<Record<string, string>>;
  // -----
  // What the module keeps on the device between actions, such as a number it
  // counts.
  // -----
  readonly kept?: { readonly key: string; readonly schema: z.ZodType<ModuleRecord>; readonly initial: ModuleRecord };
};

export type WebModule = { readonly terminal?: TerminalModule };

export type WebModules = Readonly<Record<string, WebModule>>;
