import { SyncCommandSchema, type TenderType, type TerminalCopy } from "@repo/contracts";
import { idAt, parseInstant } from "@repo/core";
import { checkPicks, checkSale, meetsCustomerRule } from "@repo/pos";

import {
  bagTagCommand,
  lockerKeyDraft,
  LockerKeyRefusal,
  mayMarkRounds,
  nextPassport,
  roundCommand,
  roundRefusal,
  serialHolder,
  type BagTagAction,
  type LockerKeyAction,
  type PassportAction,
  type RoundAction,
} from "#/modules/golf";

import type { QueueEntry } from "../schemas/terminal-queue.ts";
import { skuName } from "./terminal-catalogue.ts";
import type { Till } from "./terminal-device-store.ts";
import { formatAmount } from "./terminal-money.ts";
import { paymentRefusalOf } from "./terminal-payment-check.ts";
import { orderPrices } from "./terminal-pricing.ts";
import { dueOf, tillView, type TillOrder, type TillView } from "./terminal-view.ts";

export class TillRefusal extends Error {
  constructor(message: string) {
    super(message);
    this.name = "TillRefusal";
  }
}

export const newId = () => idAt<"Command">(parseInstant(Date.now()), crypto.getRandomValues(new Uint8Array(10)));

export type TillAction =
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
  | { readonly type: "cash.pay"; readonly orderId: string; readonly tendered: number }
  | { readonly type: "line.void"; readonly orderId: string; readonly lineId: string; readonly reason: string }
  | { readonly type: "order.void"; readonly orderId: string; readonly reason: string }
  | PassportAction
  | BagTagAction
  | LockerKeyAction
  | RoundAction;

export type Signer = { readonly staffId: string; readonly terminalCode: string };

export const cashTender = (copy: TerminalCopy): TenderType | null => {
  const cash = copy.tenderTypes.filter((tender) => tender.kind === "cash");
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
  { skuId, choiceIds, note }: Extract<TillAction, { type: "item.add" }>,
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

const payCash = (copy: TerminalCopy, view: TillView, order: TillOrder, tendered: number) => {
  const tender = cashTender(copy);
  if (tender === null) throw new TillRefusal("This business has no cash tender type yet");
  const refusal = paymentRefusalOf(order);
  if (refusal !== null) throw new TillRefusal(refusal.message);
  const amount = dueOf(order);
  const allocation = { orderId: order.id, kind: "charge" as const, amount, version: order.version };
  const check = checkSale({ tender, amount, tendered, reference: null, allocations: [allocation] });
  if (check.refusal === "tendered_short") throw new TillRefusal("Cash received is less than the amount due");
  if (check.refusal === "no_change_given") throw new TillRefusal("This tender gives no change: take the exact amount");
  if (check.refusal !== null) throw new TillRefusal("This payment cannot be taken at the till");
  return {
    label: `Cash payment ${formatAmount(amount)} for ${order.number}`,
    type: "payment.record" as const,
    shiftId: openShiftOf(view),
    body: {
      id: newId(),
      kind: "sale" as const,
      tenderTypeId: tender.id,
      amount,
      tendered,
      allocations: [allocation],
    },
  };
};

const unpaidOrderIn = (view: TillView, orderId: string) => {
  const order = orderIn(view, orderId);
  if (order.paid > 0) throw new TillRefusal("Money has been taken for this order");
  return order;
};

const voidLine = (copy: TerminalCopy, view: TillView, action: Extract<TillAction, { type: "line.void" }>) => {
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

const voidOrder = (view: TillView, action: Extract<TillAction, { type: "order.void" }>) => {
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
const freeExternalId = (view: TillView, typed: string, orderId: string) => {
  const externalId = typed.trim();
  if (externalId === "") return null;
  const wanted = externalId.toLowerCase();
  const holder = view.orders.find((order) => order.id !== orderId && order.externalId?.toLowerCase() === wanted);
  if (holder === undefined) return externalId;
  const { passport, number } = holder;
  throw new TillRefusal(
    passport === null
      ? `Order ${number} already has this external ID`
      : `Passport ${passport.number} already has this bag tag`,
  );
};

const setBagTag = (view: TillView, action: BagTagAction) => {
  const { passport } = orderIn(view, action.orderId);
  if (passport === null) throw new TillRefusal("That order is not a passport");
  const bagTag = freeExternalId(view, action.bagTag, action.orderId) ?? "";
  return bagTagCommand(passport.number, { ...action, bagTag });
};

const setCaddie = (order: TillOrder, caddieId: string) => {
  if (order.passport === null) throw new TillRefusal("That order is not a passport");
  const label = `Set the caddie of passport ${order.passport.number}`;
  return { label, type: "golf.set_caddie" as const, orderId: order.id, body: { caddieId } };
};

const markRound = (order: TillOrder, action: RoundAction) => {
  if (order.passport === null) throw new TillRefusal("That order is not a passport");
  const refusal = roundRefusal(order.passport, action);
  if (refusal !== null) throw new TillRefusal(refusal);
  return roundCommand(order.passport, action);
};

const openPassport = (
  view: TillView,
  action: Extract<PassportAction, { type: "passport.open" }>,
  number: string,
  passportNumber: string,
) => {
  const passports = view.orders.flatMap((order) => (order.passport === null ? [] : [order.passport]));
  const holder = serialHolder(passports, action.paperSerial);
  if (holder !== null) throw new TillRefusal(`Passport ${holder.number} already has this paper serial`);
  const { type: _type, orderId, ...details } = action;
  const body = { ...details, id: orderId, number, passportNumber };
  return { label: `Open passport ${passportNumber}`, type: "golf.open_passport" as const, body };
};

const lockerKey = (copy: TerminalCopy, order: TillOrder, action: LockerKeyAction, at: number) => {
  if (order.passport === null) throw new TillRefusal("Only a passport takes a locker key");
  const lost = {
    skuId: copy.golf?.lostKeySkuId ?? null,
    priceDataVersion: copy.prices.version,
    price: orderPrices(copy, order, at).price,
  };
  try {
    const drafted = lockerKeyDraft(order.passport.lockerKey, action, lost, newId);
    return { ...drafted, label: `${drafted.label} on ${order.number}` };
  } catch (error) {
    throw error instanceof LockerKeyRefusal ? new TillRefusal(error.message) : error;
  }
};

type NextNumbers = { readonly order: string; readonly passport: string };

const draft = (copy: TerminalCopy, view: TillView, action: TillAction, next: NextNumbers, at: number) => {
  const number = next.order;
  switch (action.type) {
    case "passport.open":
      return openPassport(view, action, number, next.passport);
    case "passport.set_caddie":
      return setCaddie(orderIn(view, action.orderId), action.caddieId);
    case "passport.tag":
      return setBagTag(view, action);
    case "passport.set_round":
    case "passport.set_rating":
    case "passport.extend_round":
      return markRound(orderIn(view, action.orderId), action);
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
      const externalId = freeExternalId(view, action.externalId, action.orderId);
      const body = { id: action.orderId, number, customerId: action.customerId, externalId };
      return { label: `Open order ${number}`, type: "order.open" as const, body };
    }
    case "item.add":
      return addItem(copy, orderIn(view, action.orderId), action, at);
    case "cash.pay":
      return payCash(copy, view, orderIn(view, action.orderId), action.tendered);
    case "line.void":
      return voidLine(copy, view, action);
    case "order.void":
      return voidOrder(view, action);
    case "key.lend":
    case "key.return":
    case "key.lose":
      return lockerKey(copy, orderIn(view, action.orderId), action, at);
  }
};

// -----
// The change for the payment just queued. It is read from the action itself:
// the amount due may have moved since the screen was drawn.
// -----
export const changeOf = ({ queue }: Till) => {
  const command = queue.at(-1)?.command;
  if (command?.type !== "payment.record" || command.body.kind !== "sale") return 0;
  return (command.body.tendered ?? command.body.amount) - command.body.amount;
};

// -----
// An action is worked out from the till as it is at the moment it is queued, not
// as a screen last drew it, so a second tab cannot act on an old order.
// -----
export const queueAction =
  (action: TillAction, { staffId, terminalCode }: Signer, at: number) =>
  (till: Till): Till => {
    const { copy, queue, revoked } = till;
    if (revoked) throw new TillRefusal("A manager revoked this terminal");
    if (copy === null) throw new TillRefusal("This terminal has no terminal copy yet");
    const marking = action.type === "passport.set_round" || action.type === "passport.set_rating";
    if (marking && !mayMarkRounds(copy, staffId)) throw new TillRefusal("Your permission role does not allow this");
    const opening = action.type === "order.open" || action.type === "passport.open";
    const counter = opening ? till.counter + 1 : till.counter;
    const view = tillView(copy, queue);
    const known = { ...copy, customers: view.customers };
    const passport = nextPassport(copy, till.passportCount, terminalCode, at);
    const next = { order: orderNumber(terminalCode, counter), passport: passport.number };
    const { label, ...sent } = draft(known, view, action, next, at);
    const passportCount = action.type === "passport.open" ? passport.count : till.passportCount;
    const envelope = { commandId: newId(), staffId, at: new Date(at).toISOString() };
    const entry: QueueEntry = {
      command: SyncCommandSchema.parse({ ...envelope, ...sent }),
      label,
      status: "waiting",
      code: null,
      flags: [],
      inCopy: false,
      seen: false,
    };
    return { copy, queue: [...queue, entry], counter, passportCount, revoked };
  };
