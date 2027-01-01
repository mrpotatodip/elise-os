import type { TenderType, TerminalCopy } from "@repo/contracts";
import { idAt, parseInstant } from "@repo/core";
import { checkPicks, checkSale, meetsCustomerRule, splitLine } from "@repo/pos";

import {
  type DraftContext,
  type ModuleAction,
  type TillOrder,
  TillRefusal,
  type TillView,
  type WebModules,
} from "#/modules/shared";
import type { WiredAction } from "#/wiring";

import type { QueueEntry } from "../schemas/terminal-queue.ts";
import { skuName } from "./terminal-catalogue.ts";
import type { Till } from "./terminal-device-store.ts";
import { isPosCommand, terminalModules, terminalSchemas } from "./terminal-module-set.ts";
import { formatAmount } from "./terminal-money.ts";
import { paymentRefusalOf } from "./terminal-payment-check.ts";
import { orderPrices } from "./terminal-pricing.ts";
import { dueOf, tillView } from "./terminal-view.ts";

export const newId = () => idAt<"Command">(parseInstant(Date.now()), crypto.getRandomValues(new Uint8Array(10)));

type PosAction =
  | { readonly type: "shift.open"; readonly openingFloat: number }
  | { readonly type: "shift.close"; readonly countedCash: number; readonly reason: string }
  | { readonly type: "customer.add"; readonly partyId: string; readonly name: string }
  | {
      readonly type: "order.open";
      readonly orderId: string;
      readonly customerId: string | null;
      readonly externalId: string;
    }
  | {
      readonly type: "item.add";
      readonly orderId: string;
      readonly skuId: string;
      readonly choiceIds: string[];
      readonly note: string;
    }
  | {
      readonly type: "order.pay";
      // -----
      // One payment takes what is due on each of them.
      // -----
      readonly orderIds: readonly string[];
      readonly tenderTypeId: string;
      // -----
      // Null for a tender that gives no change: it takes what is due.
      // -----
      readonly tendered: number | null;
      readonly reference: string;
    }
  | { readonly type: "line.void"; readonly orderId: string; readonly lineId: string; readonly reason: string }
  | {
      readonly type: "line.split";
      readonly orderId: string;
      readonly lineId: string;
      readonly newLineId: string;
      readonly part: { readonly quantity: number } | { readonly amount: number };
    }
  | { readonly type: "line.move"; readonly orderId: string; readonly lineId: string; readonly toOrderId: string }
  | { readonly type: "order.void"; readonly orderId: string; readonly reason: string };

export type TillAction = PosAction | WiredAction;

const POS_ACTIONS = {
  "shift.open": true,
  "shift.close": true,
  "customer.add": true,
  "order.open": true,
  "item.add": true,
  "order.pay": true,
  "line.void": true,
  "line.split": true,
  "line.move": true,
  "order.void": true,
} satisfies Record<PosAction["type"], true>;

const isPosAction = (action: TillAction | ModuleAction): action is PosAction => Object.hasOwn(POS_ACTIONS, action.type);

export type Signer = { readonly staffId: string; readonly terminalCode: string };

export const cashTender = (tenders: readonly TenderType[]): TenderType | null => {
  const cash = tenders.filter((tender) => tender.kind === "cash");
  return cash.find((tender) => !tender.needsReference) ?? cash[0] ?? null;
};

const orderNumber = (terminalCode: string, counter: number) => `${terminalCode}-${String(counter).padStart(5, "0")}`;

const orderIn = (view: TillView, orderId: string): TillOrder => {
  const order = view.orders.find((each) => each.id === orderId);
  if (order === undefined) throw new TillRefusal("That order is no longer open");
  return order;
};

const openShiftOf = (view: TillView) => {
  if (view.shiftId === null) throw new TillRefusal("No shift is open");
  return view.shiftId;
};

// -----
// The customer rule of the item, of each choice and of each bundle part, as the
// server applies it. A customer the copy does not hold is left to the server.
// -----
const checkCustomer = (copy: TerminalCopy, order: TillOrder, skuIds: readonly string[]) => {
  const customer = copy.customers.find((each) => each.id === order.customerId);
  if (order.customerId !== null && customer === undefined) return;
  const kind = customer?.kind ?? null;
  const skus = copy.catalogue.skus.filter((sku) => skuIds.includes(sku.id));
  if (skus.every((sku) => meetsCustomerRule(sku.customerRule, kind))) return;
  throw new TillRefusal(
    kind === null ? "This item needs a customer on the order" : "This item needs a named person on the order",
  );
};

const addItem = (
  copy: TerminalCopy,
  order: TillOrder,
  { skuId, choiceIds, note }: Extract<PosAction, { type: "item.add" }>,
  at: number,
) => {
  if (order.voided) throw new TillRefusal("This order is void");
  const sku = copy.catalogue.skus.find((each) => each.id === skuId);
  if (sku === undefined) throw new TillRefusal("That item is not in the terminal copy");
  const prices = orderPrices(copy, order, at);
  const noted = note.trim() === "" ? {} : { note: note.trim() };
  const sold = { id: newId(), skuId, quantity: 1, priceDataVersion: copy.prices.version, ...noted };
  const label = `Add ${skuName(copy, skuId)} to ${order.number}`;
  const ofBundle = copy.catalogue.bundles.find((bundle) => bundle.skuId === skuId);
  const picked = copy.catalogue.modifierGroups
    .flatMap((group) => group.choices)
    .filter((choice) => choiceIds.includes(choice.id));
  const parts = [...picked, ...(ofBundle?.components ?? [])].map((part) => part.skuId);
  checkCustomer(copy, order, [skuId, ...parts]);
  if (ofBundle !== undefined) {
    const bundle = prices.bundle(skuId);
    if (bundle === null) throw new TillRefusal("This bundle has no price");
    const lines = bundle.lines.map(({ amount, ...line }) => ({ ...line, id: newId(), net: amount }));
    return { label, type: "order.sell_bundle" as const, orderId: order.id, body: { ...sold, lines } };
  }
  const product = copy.catalogue.products.find((each) => each.id === sku.productId);
  const groups = copy.catalogue.modifierGroups.filter((group) => product?.modifierGroupIds.includes(group.id));
  const offered = groups.map((group) => ({ ...group, choiceIds: group.choices.map((choice) => choice.id) }));
  if (checkPicks(offered, choiceIds) !== null) throw new TillRefusal("Check how many choices each group takes");
  const price = prices.price(skuId);
  if (price === null) throw new TillRefusal("This item has no price");
  const modifiers = choiceIds.map((choiceId) => {
    const choice = groups.flatMap((group) => group.choices).find((each) => each.id === choiceId);
    const chosen = choice === undefined ? null : prices.price(choice.skuId);
    if (chosen === null) throw new TillRefusal("A choice has no price");
    return { choiceId, ...chosen };
  });
  return { label, type: "order.add_line" as const, orderId: order.id, body: { ...sold, ...price, modifiers } };
};

type Drafting = { readonly copy: TerminalCopy; readonly view: TillView; readonly modules: WebModules };

const payOrder = (
  { copy, view, modules }: Drafting,
  { orderIds, tenderTypeId, tendered, reference }: Extract<PosAction, { type: "order.pay" }>,
) => {
  const tender = copy.tenderTypes.find((each) => each.id === tenderTypeId);
  if (tender === undefined) throw new TillRefusal("That tender type is not in the terminal copy");
  const orders = orderIds.map((orderId) => orderIn(view, orderId));
  const numbers = orders.map((order) => order.number).join(", ");
  const allocations = orders.map((order) => {
    const named = orders.length === 1 ? "" : `${order.number}: `;
    const refusal = paymentRefusalOf(modules, copy, order);
    if (refusal !== null) throw new TillRefusal(`${named}${refusal.message}`);
    const due = dueOf(order);
    if (order.voided || due <= 0) throw new TillRefusal(`${named}Nothing is due on this order`);
    return { orderId: order.id, kind: "charge" as const, amount: due, version: order.version };
  });
  const amount = allocations.reduce((sum, allocation) => sum + allocation.amount, 0);
  const typed = reference.trim() === "" ? null : reference.trim();
  const check = checkSale({ tender, amount, tendered, reference: typed, allocations });
  if (check.refusal === "reference_required") throw new TillRefusal("Enter the reference number");
  if (check.refusal === "tendered_short") throw new TillRefusal("The amount received is less than the amount due");
  if (check.refusal === "no_change_given") throw new TillRefusal("This tender gives no change: take the exact amount");
  if (check.refusal !== null) throw new TillRefusal("This payment cannot be taken at the till");
  const handed = tendered === null ? {} : { tendered };
  const referred = typed === null ? {} : { reference: typed };
  return {
    label: `${tender.name} payment ${formatAmount(amount)} for ${numbers}`,
    type: "payment.record" as const,
    shiftId: openShiftOf(view),
    body: {
      id: newId(),
      kind: "sale" as const,
      tenderTypeId: tender.id,
      amount,
      ...handed,
      ...referred,
      allocations,
    },
  };
};

const unpaidOrderIn = (view: TillView, orderId: string) => {
  const order = orderIn(view, orderId);
  if (order.paid > 0) throw new TillRefusal("Money has been taken for this order");
  return order;
};

const voidLine = (copy: TerminalCopy, view: TillView, action: Extract<PosAction, { type: "line.void" }>) => {
  const order = unpaidOrderIn(view, action.orderId);
  const line = order.lines.find((each) => each.id === action.lineId && each.status === "active");
  if (line === undefined) throw new TillRefusal("That line is no longer on the order");
  return {
    label: `Void ${skuName(copy, line.skuId)} on ${order.number}`,
    type: "order.void_line" as const,
    orderId: order.id,
    lineId: line.id,
    body: { version: order.version, reason: action.reason },
  };
};

const activeLineOn = (order: TillOrder, lineId: string) => {
  const line = order.lines.find((each) => each.id === lineId && each.status === "active");
  if (line === undefined) throw new TillRefusal("That line is no longer on the order");
  return line;
};

const splitAction = (copy: TerminalCopy, view: TillView, action: Extract<PosAction, { type: "line.split" }>) => {
  const order = unpaidOrderIn(view, action.orderId);
  const line = activeLineOn(order, action.lineId);
  if (splitLine(line, action.part) === null) throw new TillRefusal("A split takes less than the whole line");
  return {
    label: `Split ${skuName(copy, line.skuId)} on ${order.number}`,
    type: "order.split_line" as const,
    orderId: order.id,
    lineId: line.id,
    body: { version: order.version, newLineId: action.newLineId, ...action.part },
  };
};

const moveAction = (copy: TerminalCopy, view: TillView, action: Extract<PosAction, { type: "line.move" }>) => {
  const order = unpaidOrderIn(view, action.orderId);
  const line = activeLineOn(order, action.lineId);
  const target = orderIn(view, action.toOrderId);
  if (target.id === order.id) throw new TillRefusal("The line is already on that order");
  if (target.voided || target.closed) throw new TillRefusal("A paid or void order never changes");
  const bundled = line.bundle ? [line.bundle.skuId] : [];
  checkCustomer(copy, target, [line.skuId, ...bundled, ...line.modifierSkuIds]);
  return {
    label: `Move ${skuName(copy, line.skuId)} from ${order.number} to ${target.number}`,
    type: "order.move_line" as const,
    orderId: order.id,
    lineId: line.id,
    body: { version: order.version, toOrderId: target.id },
  };
};

const voidOrder = (view: TillView, action: Extract<PosAction, { type: "order.void" }>) => {
  const order = unpaidOrderIn(view, action.orderId);
  return {
    label: `Void order ${order.number}`,
    type: "order.void" as const,
    orderId: order.id,
    body: { version: order.version, reason: action.reason },
  };
};

// -----
// Only the orders this terminal knows of. The server refuses one that another
// terminal took since the last copy.
// -----
const freeExternalId = ({ view, modules }: Drafting, typed: string, orderId: string) => {
  const externalId = typed.trim();
  if (externalId === "") return null;
  const wanted = externalId.toLowerCase();
  const holder = view.orders.find((order) => order.id !== orderId && order.externalId?.toLowerCase() === wanted);
  if (holder === undefined) return externalId;
  const taken = terminalModules(modules)
    .map(([, module]) => module.externalIdTaken?.(holder) ?? null)
    .find((message) => message !== null);
  throw new TillRefusal(taken ?? `Order ${holder.number} already has this external ID`);
};

const draftPos = (drafting: Drafting, action: PosAction, number: string, at: number) => {
  const { copy, view } = drafting;
  switch (action.type) {
    case "shift.open":
      return {
        label: "Open shift",
        type: "shift.open" as const,
        body: { id: newId(), openingFloat: action.openingFloat },
      };
    case "shift.close": {
      const { countedCash, reason } = action;
      const body = { countedCash, reason };
      return { label: "Close shift", type: "shift.close" as const, shiftId: openShiftOf(view), body };
    }
    case "customer.add": {
      const body = { partyId: action.partyId, name: action.name };
      return { label: `Add customer ${action.name}`, type: "customer.add" as const, body };
    }
    case "order.open": {
      const externalId = freeExternalId(drafting, action.externalId, action.orderId);
      const body = { id: action.orderId, number, customerId: action.customerId, externalId };
      return { label: `Open order ${number}`, type: "order.open" as const, body };
    }
    case "item.add":
      return addItem(copy, orderIn(view, action.orderId), action, at);
    case "order.pay":
      return payOrder(drafting, action);
    case "line.void":
      return voidLine(copy, view, action);
    case "line.split":
      return splitAction(copy, view, action);
    case "line.move":
      return moveAction(copy, view, action);
    case "order.void":
      return voidOrder(view, action);
  }
};

type Turn = { readonly signer: Signer; readonly at: number; readonly number: string; readonly kept: Till["kept"] };

const draftModule = (drafting: Drafting, action: ModuleAction, { signer, at, number, kept }: Turn) => {
  const { copy, view } = drafting;
  const context: Omit<DraftContext, "kept"> = {
    copy,
    view,
    at,
    newId,
    staffId: signer.staffId,
    terminalCode: signer.terminalCode,
    orderNumber: number,
    orderIn: (orderId) => orderIn(view, orderId),
    price: (order, skuId) => orderPrices(copy, order, at).price(skuId),
    externalId: (typed, orderId) => freeExternalId(drafting, typed, orderId),
  };
  for (const [name, module] of terminalModules(drafting.modules)) {
    const drafted = module.draft?.({ ...context, kept: kept[name] ?? module.kept?.initial }, action) ?? null;
    if (drafted !== null) return { name, drafted };
  }
  throw new TillRefusal("This terminal cannot do that");
};

// -----
// The change for the payment just queued. It is read from the action itself:
// the amount due may have moved since the screen was drawn.
// -----
export const changeOf = ({ queue }: Till) => {
  const command = queue.at(-1)?.command;
  if (command === undefined || !isPosCommand(command)) return 0;
  if (command.type !== "payment.record" || command.body.kind !== "sale") return 0;
  return (command.body.tendered ?? command.body.amount) - command.body.amount;
};

// -----
// An action is worked out from the till as it is at the moment it is queued, not
// as a screen last drew it, so a second tab cannot act on an old order.
// -----
export const queueAction =
  (modules: WebModules) =>
  (action: TillAction | ModuleAction, signer: Signer, at: number) =>
  (till: Till): Till => {
    const { copy, queue, revoked, kept } = till;
    if (revoked) throw new TillRefusal("A manager revoked this terminal");
    if (copy === null) throw new TillRefusal("This terminal has no terminal copy yet");
    const view = tillView(copy, queue, modules);
    const drafting = { copy: { ...copy, customers: view.customers }, view, modules };
    const number = orderNumber(signer.terminalCode, till.counter + 1);
    let sent: object;
    let label: string;
    let counter = till.counter;
    let nextKept = kept;
    if (isPosAction(action)) {
      ({ label, ...sent } = draftPos(drafting, action, number, at));
      if (action.type === "order.open") counter += 1;
    } else {
      const { name, drafted } = draftModule(drafting, action, { signer, at, number, kept });
      ({ label, command: sent } = drafted);
      if (drafted.opensOrder === true) counter += 1;
      if (drafted.kept !== undefined) nextKept = { ...kept, [name]: drafted.kept };
    }
    const envelope = { commandId: newId(), staffId: signer.staffId, at: new Date(at).toISOString() };
    const entry: QueueEntry = {
      command: terminalSchemas(modules).command.parse({ ...envelope, ...sent }),
      label,
      status: "waiting",
      code: null,
      flags: [],
      inCopy: false,
      seen: false,
    };
    return { copy, queue: [...queue, entry], counter, kept: nextKept, revoked };
  };
