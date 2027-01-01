import { isRoundOver } from "@repo/golf";
import { orderTotal } from "@repo/pos";

import type { BagDrop } from "@repo/contracts";

import type { TillOrder } from "#/modules/shared";

import { passportOf } from "./golf-passport-actions.ts";

// -----
// Whether an order still takes its external ID: while it is open, while its
// dropped bag is not released, and for a tag from no bag drop while the round
// has not ended (ADR 0047).
// -----
export const holdsTag = (order: TillOrder) => {
  if (!order.closed) return true;
  const passport = passportOf(order);
  if (passport === null) return false;
  return passport.bag === "held" || (passport.bag === "none" && !isRoundOver(passport.state));
};

export const tagHolder = (orders: readonly TillOrder[], bagTag: string) => {
  const wanted = bagTag.toLowerCase();
  return orders.find((order) => order.externalId?.toLowerCase() === wanted && holdsTag(order)) ?? null;
};

// -----
// An order and every order linked to it.
// -----
const linkedChain = (orders: readonly TillOrder[], orderId: string): readonly TillOrder[] => [
  ...orders.filter((order) => order.id === orderId),
  ...orders.filter((order) => order.linkedOrderId === orderId).flatMap((order) => linkedChain(orders, order.id)),
];

// -----
// The passport whose bag it is, the one that took the drop or else one tagged
// with its tag, and whether anything on its orders is still to be paid.
// -----
export const bagState = (orders: readonly TillOrder[], { passportOrderId, bagTag }: BagDrop) => {
  const holder = passportOrderId === null ? tagHolder(orders, bagTag) : null;
  const orderId = passportOrderId ?? (holder !== null && passportOf(holder) !== null ? holder.id : null);
  const chain = orderId === null ? [] : linkedChain(orders, orderId);
  const owes = chain.some((order) => !order.closed && orderTotal(order.lines) > order.paid);
  return { orderId, owes };
};
