import { Effect } from "effect";
import {
  findOrderCustomer,
  findPassport,
  findTerminalCode,
  insertPassport,
  isModuleOn,
  listActivePassports,
  listCaddies,
  listPaidPassportOrders,
  setRoundCaddie,
  sumChargesByOrder,
} from "@repo/db";
import { isPassportNumberOf, mayChooseCaddie, PASSPORT_ORDER_TYPE } from "@repo/golf";
import { HolesSchema } from "@repo/contracts";

import type { GolfCopy, OpenPassportBody, Passport } from "@repo/contracts";
import type { PassportRow, StaffContext, TerminalRef, Tx } from "@repo/db";

import type { AppDeps } from "#/lib/app-deps";
import { type DbError, dbQuery, NotFound, Refused } from "#/lib/effect-runner";
import { toOrder } from "#/lib/order-reads";
import { type WriteError, writeQuery } from "#/lib/write-query";
import { openOrderSvc } from "#/modules/orders/handlers/orders-svc";

import { requireActiveCaddie } from "./caddie-svc";

const toPassport = (row: PassportRow): Passport => {
  const { orderId, number, paperSerial, playerId, state, holes, cartNumber, teeTime, caddieId } = row;
  if (playerId === null) throw new Error("A passport's order has no customer");
  const round = { state, holes: HolesSchema.nullable().parse(holes), cartNumber, teeTime, caddieId };
  return { orderId, number, paperSerial, playerId, round };
};

export const getPassportSvc = (
  tx: Tx,
  terminal: TerminalRef,
  orderId: string,
): Effect.Effect<Passport, DbError | NotFound> =>
  Effect.gen(function* () {
    const { tenantId, storeId } = terminal;
    const row = yield* dbQuery(() => findPassport(tx, tenantId, storeId, orderId));
    return row === null ? yield* new NotFound() : toPassport(row);
  });

const idTaken = () => new Refused({ status: 409, code: "ORDER_ID_TAKEN", message: "An order has this ID" });

// -----
// The order and its golf record are written in the caller's one transaction, so
// neither exists without the other (ADR 0024). An order that is open already is
// never turned into a passport.
// -----
export const openPassportSvc = (
  deps: AppDeps,
  tx: Tx,
  terminal: TerminalRef,
  staff: StaffContext,
  body: OpenPassportBody,
): Effect.Effect<Passport, WriteError> =>
  Effect.gen(function* () {
    const { tenantId } = terminal;
    const { id, number, playerId, passportNumber, paperSerial, holes, cartNumber, teeTime, caddieId } = body;
    const code = yield* dbQuery(() => findTerminalCode(tx, terminal));
    if (code === null || !isPassportNumberOf(passportNumber, code)) {
      const message = "A passport number carries its terminal's code";
      return yield* new Refused({ status: 422, code: "PASSPORT_NUMBER_WRONG_TERMINAL", message });
    }
    const player = yield* dbQuery(() => findOrderCustomer(tx, tenantId, playerId));
    if (player === null) return yield* new NotFound();
    if (caddieId !== null) yield* requireActiveCaddie(tx, tenantId, caddieId);
    const order = { id, number, customerId: playerId, orderGroupId: null, externalId: null };
    yield* openOrderSvc(deps, tx, terminal, staff, { ...order, orderType: PASSPORT_ORDER_TYPE });
    const passport = { orderId: id, number: passportNumber, paperSerial };
    yield* writeQuery(() => insertPassport(tx, tenantId, passport, { holes, cartNumber, teeTime, caddieId }));
    const opened = yield* getPassportSvc(tx, terminal, id);
    const same = opened.number === passportNumber && opened.paperSerial === paperSerial && opened.playerId === playerId;
    return same ? opened : yield* idTaken();
  });

export const setCaddieSvc = (
  tx: Tx,
  terminal: TerminalRef,
  orderId: string,
  caddieId: string,
): Effect.Effect<Passport, WriteError> =>
  Effect.gen(function* () {
    const { tenantId } = terminal;
    const passport = yield* getPassportSvc(tx, terminal, orderId);
    yield* requireActiveCaddie(tx, tenantId, caddieId);
    if (!mayChooseCaddie(passport.round.state)) {
      return yield* new Refused({ status: 409, code: "ROUND_ENDED", message: "This round has ended" });
    }
    yield* writeQuery(() => setRoundCaddie(tx, tenantId, orderId, caddieId));
    return { ...passport, round: { ...passport.round, caddieId } };
  });

// -----
// The golf module's part of the terminal copy.
// -----
export const golfCopySvc = (tx: Tx, terminal: TerminalRef): Effect.Effect<GolfCopy | null, DbError> =>
  Effect.gen(function* () {
    const { tenantId, storeId } = terminal;
    if (!(yield* dbQuery(() => isModuleOn(tx, tenantId, "golf")))) return null;
    const caddies = yield* dbQuery(() => listCaddies(tx, tenantId));
    const rows = yield* dbQuery(() => listActivePassports(tx, tenantId, storeId));
    const closed = yield* dbQuery(() => listPaidPassportOrders(tx, tenantId, storeId));
    const paid = yield* dbQuery(() =>
      sumChargesByOrder(
        tx,
        tenantId,
        closed.map(({ order }) => order.id),
      ),
    );
    const closedOrders = closed.map(({ order, lines }) => ({
      ...toOrder(order, lines),
      paid: paid.get(order.id) ?? 0,
    }));
    return { passports: rows.map(toPassport), caddies, closedOrders };
  });
