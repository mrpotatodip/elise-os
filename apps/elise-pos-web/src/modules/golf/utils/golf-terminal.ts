import { type GolfSyncCommand, type LockerKey, MODULE_CONTRACTS, type QueuedCommand } from "@repo/contracts";
import { isRoundOver, lockerKeyCheck } from "@repo/golf";
import { lineNet } from "@repo/pos";
import { z } from "zod";

import {
  type ApplyContext,
  counterChannel,
  type Drafted,
  type DraftContext,
  type ModuleAction,
  newOrder,
  onOrder,
  type TerminalModule,
  type TillLine,
  type TillOrder,
  TillRefusal,
  type TillView,
} from "#/modules/shared";

import {
  type BagDropAction,
  bagDropCommand,
  type BagReleaseAction,
  bagReleaseCommand,
  heldBags,
  registerBags,
} from "./golf-bag-actions.ts";
import { bagState, tagHolder } from "./golf-bag-state.ts";
import {
  type LockerKeyAction,
  type LockerKeyCommand,
  lockerKeyDraft,
  LockerKeyRefusal,
  queuedLockerKey,
} from "./golf-locker-key-actions.ts";
import {
  type BagTagAction,
  bagTagCommand,
  closedPassportOrders,
  golfPartOf,
  NO_PASSPORTS,
  nextPassport,
  type PassportAction,
  passportIn,
  passportOf,
  queuedPassport,
  serialHolder,
  staysWhenClosed,
  type TillPassport,
} from "./golf-passport-actions.ts";
import { mayMarkRounds, type RoundAction, roundCommand, roundRefusal } from "./golf-round-actions.ts";
import { feeLines, repeatedFeeQuestion } from "./golf-round-fees.ts";

export type GolfAction =
  | PassportAction
  | BagTagAction
  | LockerKeyAction
  | RoundAction
  | BagDropAction
  | BagReleaseAction;

const PassportCountSchema = z.object({ date: z.string(), count: z.int().nonnegative() });

const ACTIONS = {
  "passport.open": true,
  "passport.set_caddie": true,
  "passport.set_cart": true,
  "passport.tag": true,
  "passport.set_round": true,
  "passport.set_rating": true,
  "passport.extend_round": true,
  "key.lend": true,
  "key.return": true,
  "key.lose": true,
  "bag.drop": true,
  "bag.release": true,
} satisfies Record<GolfAction["type"], true>;

const isGolfAction = (action: ModuleAction): action is GolfAction => Object.hasOwn(ACTIONS, action.type);

const isGolfCommand = (command: QueuedCommand): command is GolfSyncCommand => command.type.startsWith("golf.");

const onPassportOf = (order: TillOrder, refusal: string) => {
  const passport = passportOf(order);
  if (passport === null) throw new TillRefusal(refusal);
  return passport;
};

const drafted = <Sent extends { readonly label: string; readonly type: string }>({ label, ...command }: Sent) => ({
  label,
  command,
});

const tagRefusal = (holder: TillOrder) => {
  const passport = passportOf(holder);
  return passport === null
    ? `Order ${holder.number} already has this external ID`
    : `Passport ${passport.number} already has this bag tag`;
};

const openPassport = (context: DraftContext, action: Extract<PassportAction, { type: "passport.open" }>) => {
  const { copy, view, kept, terminalCode, at, orderNumber } = context;
  const passports = view.orders.flatMap((order) => passportOf(order) ?? []);
  const holder = serialHolder(passports, action.paperSerial);
  if (holder !== null) throw new TillRefusal(`Passport ${holder.number} already has this paper serial`);
  if (action.bagDropId !== null) {
    const drop = registerBags(view.parts).find((bag) => bag.id === action.bagDropId);
    if (drop?.passportOrderId !== null) throw new TillRefusal("That bag is not waiting for a passport");
    const other = tagHolder(view.orders, drop.bagTag);
    if (other !== null) throw new TillRefusal(tagRefusal(other));
  }
  const next = nextPassport(copy, PassportCountSchema.parse(kept), terminalCode, at);
  const { type: _type, orderId, ...details } = action;
  const body = { ...details, id: orderId, number: orderNumber, passportNumber: next.number };
  const command = { type: "golf.open_passport" as const, body };
  const player = view.customers.find((customer) => customer.id === action.playerId)?.name;
  const label = `Open passport ${player === undefined ? next.number : `for ${player}`}`;
  return { label, command, opensOrder: true, kept: next.count };
};

// -----
// What the activity list calls a passport: its player, or its number.
// -----
const whoOf = ({ view }: DraftContext, order: TillOrder, passport: TillPassport) =>
  view.customers.find((customer) => customer.id === order.customerId)?.name ?? `passport ${passport.number}`;

const lockerKey = (context: DraftContext, action: LockerKeyAction) => {
  const order = context.orderIn(action.orderId);
  const passport = onPassportOf(order, "Only a passport takes a locker key");
  const lost = {
    skuId: context.copy.golf?.lostKeySkuId ?? null,
    priceDataVersion: context.copy.prices.version,
    price: (skuId: string) => context.price(order, skuId),
  };
  try {
    const { label, ...command } = lockerKeyDraft(passport.lockerKey, action, lost, context.newId);
    return { label: `${label} for ${whoOf(context, order, passport)}`, command };
  } catch (error) {
    throw error instanceof LockerKeyRefusal ? new TillRefusal(error.message) : error;
  }
};

const setBagTag = (context: DraftContext, action: BagTagAction) => {
  const order = context.orderIn(action.orderId);
  const passport = onPassportOf(order, "That order is not a passport");
  const bagTag = context.externalId(action.bagTag, action.orderId) ?? "";
  return drafted(bagTagCommand(whoOf(context, order, passport), { ...action, bagTag }));
};

const setCaddie = (context: DraftContext, orderId: string, caddieId: string) => {
  const order = context.orderIn(orderId);
  const passport = onPassportOf(order, "That order is not a passport");
  const command = { type: "golf.set_caddie" as const, orderId: order.id, body: { caddieId } };
  return { label: `Set the caddie of ${whoOf(context, order, passport)}`, command };
};

const requireRoundMark = ({ copy, staffId }: DraftContext) => {
  if (!mayMarkRounds(copy, staffId)) throw new TillRefusal("Your permission role does not allow this");
};

const setCart = (context: DraftContext, orderId: string, cartNumber: string | null) => {
  requireRoundMark(context);
  const order = context.orderIn(orderId);
  const passport = onPassportOf(order, "That order is not a passport");
  if (isRoundOver(passport.state)) throw new TillRefusal("This round has ended");
  const command = { type: "golf.set_cart" as const, orderId: order.id, body: { cartNumber } };
  const who = whoOf(context, order, passport);
  const label = cartNumber === null ? `Clear the cart of ${who}` : `Cart ${cartNumber} for ${who}`;
  return { label, command };
};

const markRound = (context: DraftContext, action: RoundAction) => {
  const marking = action.type === "passport.set_round" || action.type === "passport.set_rating";
  if (marking) requireRoundMark(context);
  const order = context.orderIn(action.orderId);
  const passport = onPassportOf(order, "That order is not a passport");
  const refusal = roundRefusal(passport, action);
  if (refusal !== null) throw new TillRefusal(refusal);
  return drafted(roundCommand(whoOf(context, order, passport), action));
};

// -----
// A tag is taken while another bag has it, or an order that still holds it.
// -----
const dropBag = (context: DraftContext, action: BagDropAction) => {
  const wanted = action.bagTag.toLowerCase();
  if (registerBags(context.view.parts).some((bag) => bag.bagTag.toLowerCase() === wanted)) {
    throw new TillRefusal("Another bag has this tag");
  }
  const holder = tagHolder(context.view.orders, action.bagTag);
  if (holder !== null) throw new TillRefusal(tagRefusal(holder));
  return bagDropCommand(action, context.newId());
};

const releaseBag = ({ view }: DraftContext, action: BagReleaseAction) => {
  const drop = registerBags(view.parts).find((bag) => bag.id === action.bagDropId);
  if (drop === undefined) throw new TillRefusal("That bag is already released");
  if (bagState(view.orders, drop).owes) throw new TillRefusal("This bag's player has not paid");
  return bagReleaseCommand(action, drop.bagTag);
};

const draft = (context: DraftContext, action: ModuleAction): Drafted | null => {
  if (!isGolfAction(action)) return null;
  switch (action.type) {
    case "passport.open":
      return openPassport(context, action);
    case "passport.set_caddie":
      return setCaddie(context, action.orderId, action.caddieId);
    case "passport.set_cart":
      return setCart(context, action.orderId, action.cartNumber);
    case "passport.tag":
      return setBagTag(context, action);
    case "passport.set_round":
    case "passport.set_rating":
    case "passport.extend_round":
      return markRound(context, action);
    case "key.lend":
    case "key.return":
    case "key.lose":
      return lockerKey(context, action);
    case "bag.drop":
      return dropBag(context, action);
    case "bag.release":
      return releaseBag(context, action);
  }
};

const onPart = (view: TillView, orderId: string, change: (passport: TillPassport) => Partial<TillPassport>) =>
  onOrder(view, orderId, (order) => {
    const passport = passportOf(order);
    if (passport === null) return order;
    const golf = { heldKey: null, passport: { ...passport, ...change(passport) } };
    return { ...order, parts: { ...order.parts, golf } };
  });

const withLockerKey = (view: TillView, command: LockerKeyCommand) =>
  onPart(view, command.orderId, (passport) => ({ lockerKey: queuedLockerKey(passport.lockerKey, command) }));

const passportOrderOf = (orders: readonly TillOrder[], orderId: string | null): TillOrder | null => {
  const order = orders.find((each) => each.id === orderId);
  if (order === undefined) return null;
  return passportOf(order) === null ? passportOrderOf(orders, order.linkedOrderId) : order;
};

// -----
// Cancelling voids the round's lines on every order no money was taken for, as
// the server does.
// -----
const voidRoundLines = (view: TillView, orderId: string): TillView => {
  const cancelled = view.orders.find((order) => order.id === orderId);
  const roundLines = cancelled === undefined ? [] : (passportOf(cancelled)?.roundLines ?? []);
  const fees = new Set(roundLines.map((line) => line.lineId));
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

// -----
// The bag leaves the list, and its passport's order gives the tag back: an open
// one drops it, as the server does.
// -----
const releasedBag = (view: TillView, bagDropId: string): TillView => {
  const bags = registerBags(view.parts);
  const drop = bags.find((bag) => bag.id === bagDropId);
  if (drop === undefined) return view;
  const { orderId } = bagState(view.orders, drop);
  const golf = { bags: bags.filter((bag) => bag.id !== bagDropId) };
  const without = { ...view, parts: { ...view.parts, golf } };
  if (orderId === null) return without;
  const marked = onPart(without, orderId, () => ({ bag: "released" }));
  return onOrder(marked, orderId, (order) => (order.closed ? order : { ...order, externalId: null }));
};

const apply = ({ copy, sell }: ApplyContext, view: TillView, command: QueuedCommand): TillView => {
  if (!isGolfCommand(command)) return view;
  switch (command.type) {
    case "golf.drop_bag": {
      const drop = { ...command.body, takenBy: command.staffId, takenAt: command.at, passportOrderId: null };
      const golf = { bags: [...registerBags(view.parts), drop] };
      return { ...view, parts: { ...view.parts, golf } };
    }
    case "golf.release_bag":
      return releasedBag(view, command.bagDropId);
    case "golf.open_passport": {
      const { id, number, playerId: customerId, bagDropId } = command.body;
      const bags = registerBags(view.parts);
      const externalId = bags.find((bag) => bag.id === bagDropId)?.bagTag ?? null;
      const parts = { golf: { passport: queuedPassport(command), heldKey: null } };
      const opened = { ...newOrder(id, number, counterChannel(copy)), customerId, externalId, parts };
      const golf = { bags: bags.map((bag) => (bag.id === bagDropId ? { ...bag, passportOrderId: id } : bag)) };
      return { ...view, orders: [...view.orders, opened], parts: { ...view.parts, golf } };
    }
    case "golf.lend_locker_key":
    case "golf.return_locker_key":
      return withLockerKey(view, command);
    case "golf.lose_locker_key": {
      const { id, skuId, unitPrice } = command.body;
      const net = lineNet(unitPrice, [], 1);
      const line = { id, skuId, quantity: 1, net, status: "active" as const, modifierSkuIds: [], note: null };
      return sell(withLockerKey(view, command), command.orderId, [line]);
    }
    case "golf.set_round": {
      const { body } = command;
      const holesPlayed = body.state === "partial" ? body.holesPlayed : null;
      const marked = onPart(view, command.orderId, () => ({ state: body.state, holesPlayed }));
      return body.state === "cancelled" ? voidRoundLines(marked, command.orderId) : marked;
    }
    case "golf.extend_round":
      return onPart(view, command.orderId, () => ({ holes: command.body.holes }));
    case "golf.set_rating":
      return onPart(view, command.orderId, () => ({ rating: command.body.rating }));
    case "golf.set_caddie":
      return onPart(view, command.orderId, () => ({ caddieId: command.body.caddieId }));
    case "golf.set_cart":
      return onPart(view, command.orderId, () => ({ cartNumber: command.body.cartNumber }));
    case "golf.set_bag_tag":
      return onOrder(view, command.orderId, (order) => ({ ...order, externalId: command.body.bagTag }));
  }
};

// -----
// A fee sold on a passport's linked order is its round's too.
// -----
const joinRoundLines: NonNullable<TerminalModule["lines"]>["added"] = (copy, view, orderId, lines) => {
  const round = passportOrderOf(view.orders, orderId);
  const passport = round === null ? null : passportOf(round);
  if (round === null || passport === null) return view;
  const joined = onPart(view, round.id, () => ({
    roundLines: [...passport.roundLines, ...feeLines(copy, lines)],
  }));
  return passport.state === "cancelled" ? voidRoundLines(joined, round.id) : joined;
};

// -----
// A part split off a round fee is that round's too, wherever it moves (ADR 0037).
// -----
const splitRoundLines = (view: TillView, fromLineId: string, toLineId: string): TillView =>
  view.orders.reduce((seen, order) => {
    const roundLines = passportOf(order)?.roundLines ?? [];
    const from = roundLines.find((line) => line.lineId === fromLineId);
    if (from === undefined) return seen;
    return onPart(seen, order.id, () => ({ roundLines: [...roundLines, { ...from, lineId: toLineId }] }));
  }, view);

const addQuestion: NonNullable<TerminalModule["addQuestion"]> = ({ copy, view }, orderId, skuIds) => {
  const round = passportOrderOf(view.orders, orderId);
  const passport = round === null ? null : passportOf(round);
  return passport === null ? null : repeatedFeeQuestion(copy, passport.roundLines, view.orders, skuIds);
};

const linkedKey = (orders: readonly TillOrder[], order: TillOrder): LockerKey | null => {
  const key = passportOf(order)?.lockerKey ?? null;
  if (key?.status === "out") return key;
  const linked = orders.find((each) => each.id === order.linkedOrderId);
  return linked === undefined ? null : linkedKey(orders, linked);
};

const holdKeys = (orders: readonly TillOrder[]) =>
  orders.map((order) => {
    const golf = { passport: passportOf(order), heldKey: linkedKey(orders, order) };
    if (golf.passport === null && golf.heldKey === null) return order;
    return { ...order, parts: { ...order.parts, golf } };
  });

// -----
// What golf connects to the register. The words are for the server's codes.
// -----
export const golfTerminal = {
  copy: MODULE_CONTRACTS.golf.copy,
  commands: MODULE_CONTRACTS.golf.syncCommands,
  kept: { key: "passport-count", schema: PassportCountSchema, initial: NO_PASSPORTS },
  draft,
  apply,
  read: (copy, orderId) => {
    const passport = passportIn(copy, orderId);
    return passport === null ? null : { passport, heldKey: null };
  },
  readRegister: heldBags,
  keptOrders: closedPassportOrders,
  lines: { added: joinRoundLines, split: splitRoundLines },
  addQuestion,
  stays: (order) => {
    const passport = passportOf(order);
    return passport !== null && staysWhenClosed(passport);
  },
  settle: holdKeys,
  paymentCheck: (order) => lockerKeyCheck(golfPartOf(order)?.heldKey ?? null),
  externalIdTaken: (order) => {
    const passport = passportOf(order);
    return passport === null ? null : `Passport ${passport.number} already has this bag tag`;
  },
  words: {
    BAG_TAG_TAKEN: "another passport already had this bag tag",
    BAG_DROP_TAG_TAKEN: "another bag already had this tag",
    BAG_UNPAID: "the bag's player had not paid",
    BAG_RELEASED: "the bag was already released",
    PAPER_SERIAL_TAKEN: "another passport already had this paper serial",
    PASSPORT_NUMBER_TAKEN: "another passport already had this number",
    CADDIE_NOT_ACTIVE: "the caddie was no longer active",
    ROUND_ENDED: "the round had already ended",
    HOLES_NOT_MORE: "the round already had more holes",
    ROUND_MOVE: "the round had already moved on",
    CADDIE_REQUIRED: "the round had no caddie",
    ROUND_NOT_PLAYED: "the round had not gone out",
    LOCKER_KEY_OUT: "a locker key was out, so the order was not paid",
    LOCKER_KEY_ALREADY_OUT: "the passport already had a locker key out",
    LOCKER_KEY_RETURNED: "the key had already been returned",
    LOCKER_KEY_LOST: "the key had already been marked lost",
    LOST_KEY_SKU_CHANGED: "the lost-key item had changed",
  },
} satisfies TerminalModule;
