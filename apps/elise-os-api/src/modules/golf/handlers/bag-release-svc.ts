import { Effect } from "effect";
import {
  findBagDrop,
  findBagTagHolder,
  findLinkedOrders,
  findOrder,
  findPassport,
  releaseBagDrop,
  releaseExternalId,
  setExternalId,
} from "@repo/db";

import type { BagDrop, ReleaseBagBody } from "@repo/contracts";
import type { StaffContext, TerminalRef, Tx } from "@repo/db";

import type { AppDeps } from "#/lib/app-deps";
import { type DbError, dbQuery, NotFound, Refused } from "#/lib/effect-runner";
import { lockOrderCharges } from "#/lib/order-charges";
import type { WriteError } from "#/lib/write-query";

import { toBagDrop } from "./bag-drop-svc";
import { writeQuery } from "./golf-write-query";

const refuse = (code: string, message: string) => new Refused({ status: 409, code, message });

// -----
// The passport whose bag it is: the one that took the drop, or else one at this
// store tagged with the same tag, as a player's tag typed after "No bag" is.
// -----
const passportOfBag = (
  tx: Tx,
  { tenantId, storeId }: TerminalRef,
  { id, bagTag, passportOrderId }: { id: string; bagTag: string; passportOrderId: string | null },
): Effect.Effect<{ orderId: string; bag: string } | null, DbError> =>
  Effect.gen(function* () {
    const holder = passportOrderId ?? (yield* dbQuery(() => findBagTagHolder(tx, tenantId, bagTag, id)))?.orderId;
    return holder === undefined ? null : yield* dbQuery(() => findPassport(tx, tenantId, storeId, holder));
  });

// -----
// The passport's order and every order linked to it, locked so that no payment
// or line changes them before the bag is released.
// -----
const requirePaid = (tx: Tx, terminal: TerminalRef, orderId: string) =>
  Effect.gen(function* () {
    const chain = [orderId];
    for (const id of chain) {
      const linked = yield* dbQuery(() => findLinkedOrders(tx, terminal.tenantId, id));
      chain.push(...linked.map((order) => order.id));
    }
    for (const id of chain.toSorted()) {
      const charges = yield* lockOrderCharges(tx, terminal, id);
      if (charges?.order.status === "open" && charges.total > charges.paid) {
        return yield* refuse("BAG_UNPAID", "This bag's player has not paid");
      }
    }
  });

// -----
// The tag is free again: a paid order stops holding it, and an order still open,
// with nothing owed on it, gives it up.
// -----
const freeTag = (tx: Tx, { tenantId, storeId }: TerminalRef, orderId: string) =>
  Effect.gen(function* () {
    const order = yield* dbQuery(() => findOrder(tx, tenantId, storeId, orderId));
    yield* writeQuery(() =>
      order?.status === "open"
        ? setExternalId(tx, tenantId, orderId, null, false)
        : releaseExternalId(tx, tenantId, orderId),
    );
  });

export const releaseBagSvc = (
  deps: AppDeps,
  tx: Tx,
  terminal: TerminalRef,
  staff: StaffContext,
  bagDropId: string,
  { clubs }: ReleaseBagBody,
): Effect.Effect<BagDrop, WriteError> =>
  Effect.gen(function* () {
    const { tenantId, storeId } = terminal;
    const drop = yield* dbQuery(() => findBagDrop(tx, tenantId, bagDropId));
    if (drop === null || drop.storeId !== storeId) return yield* new NotFound();
    if (drop.releasedAt !== null) {
      if (drop.releasedClubs === clubs) return toBagDrop(drop);
      return yield* refuse("BAG_RELEASED", "This bag is already released");
    }
    const passport = yield* passportOfBag(tx, terminal, drop);
    if (passport !== null) yield* requirePaid(tx, terminal, passport.orderId);
    // -----
    // A passport found by its tag alone takes the drop, unless it has another.
    // -----
    const passportOrderId = drop.passportOrderId ?? (passport?.bag === "none" ? passport.orderId : null);
    const release = { releasedAt: new Date(deps.now()), releasedBy: staff.staffId, releasedClubs: clubs };
    yield* writeQuery(() => releaseBagDrop(tx, tenantId, drop.id, { ...release, passportOrderId }));
    if (passport !== null) yield* freeTag(tx, terminal, passport.orderId);
    return toBagDrop({ ...drop, passportOrderId });
  });
