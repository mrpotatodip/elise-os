import { Effect } from "effect";
import {
  findBagDrop,
  findBagTagHolder,
  findLostKeySku,
  findOrderCustomer,
  findPassport,
  findTerminalCode,
  insertPassport,
  listActiveMemberNumbers,
  listActivePassports,
  listCaddies,
  listClosedPassportOrders,
  listLockerKeys,
  listRoundLines,
  listSkuChargeTypes,
  setExternalId,
  setRoundCaddie,
  sumChargesByOrder,
  takeBagDrop,
} from "@repo/db";
import { isPassportNumberOf, mayChooseCaddie, PASSPORT_ORDER_TYPE } from "@repo/golf";
import { HolesSchema, RoundFeeTypeSchema } from "@repo/contracts";

import type { GolfCopy, OpenPassportBody, Passport } from "@repo/contracts";
import type { PassportRow, StaffContext, TerminalRef, Tx } from "@repo/db";

import type { AppDeps } from "#/lib/app-deps";
import { type DbError, dbQuery, NotFound, Refused } from "#/lib/effect-runner";
import { toOrder } from "#/lib/order-reads";
import type { WriteError } from "#/lib/write-query";
import { openOrderSvc } from "#/modules/orders/handlers/orders-svc";

import { listBagDropsSvc } from "./bag-drop-svc";
import { requireActiveCaddie } from "./caddie-svc";
import { writeQuery } from "./golf-write-query";

type LockerKeyRow = Awaited<ReturnType<typeof listLockerKeys>>[number];
type RoundLineRow = Awaited<ReturnType<typeof listRoundLines>>[number];

const toPassport = (row: PassportRow, keys: readonly LockerKeyRow[], lines: readonly RoundLineRow[]): Passport => {
  const { orderId, number, paperSerial, playerId, holes, bag, ...marked } = row;
  if (playerId === null) throw new Error("A passport's order has no customer");
  const round = { ...marked, holes: HolesSchema.nullable().parse(holes) };
  const key = keys.find((each) => each.orderId === orderId);
  const lockerKey = key === undefined ? null : { id: key.id, number: key.keyNumber, status: key.status };
  const roundLines = lines
    .filter((line) => line.orderId === orderId)
    .map(({ lineId, chargeType }) => ({ lineId, chargeType }));
  return { orderId, number, paperSerial, playerId, round, lockerKey, roundLines, bag };
};

const everyLine = (_line: RoundLineRow) => true;

// -----
// A terminal counts a line it does not hold as a paid fee, so its copy leaves
// out the void ones (ADR 0044).
// -----
const notVoid = (line: RoundLineRow) => line.status !== "void" && line.orderStatus !== "void";

const withRecords = (tx: Tx, tenantId: TerminalRef["tenantId"], rows: readonly PassportRow[], listed = everyLine) =>
  Effect.gen(function* () {
    const orderIds = rows.map((row) => row.orderId);
    const keys = yield* dbQuery(() => listLockerKeys(tx, tenantId, orderIds));
    const lines = (yield* dbQuery(() => listRoundLines(tx, tenantId, orderIds))).filter(listed);
    return rows.map((row) => toPassport(row, keys, lines));
  });

export const getPassportSvc = (
  tx: Tx,
  terminal: TerminalRef,
  orderId: string,
): Effect.Effect<Passport, DbError | NotFound> =>
  Effect.gen(function* () {
    const { tenantId, storeId } = terminal;
    const row = yield* dbQuery(() => findPassport(tx, tenantId, storeId, orderId));
    const [passport] = row === null ? [] : yield* withRecords(tx, tenantId, [row]);
    return passport ?? (yield* new NotFound());
  });

const idTaken = () => new Refused({ status: 409, code: "ORDER_ID_TAKEN", message: "An order has this ID" });

const bagRefused = (code: string, message: string) => new Refused({ status: 409, code, message });

// -----
// A passport says which bag drop it takes, or that the player has no bag.
// -----
const requireBag = (tx: Tx, terminal: TerminalRef, bagDropId: string | null | undefined) =>
  Effect.gen(function* () {
    if (bagDropId === undefined) return yield* bagRefused("BAG_REQUIRED", "Choose a bag, or no bag");
    if (bagDropId === null) return null;
    const drop = yield* dbQuery(() => findBagDrop(tx, terminal.tenantId, bagDropId));
    return drop === null || drop.storeId !== terminal.storeId ? yield* new NotFound() : drop;
  });

type TakenDrop = NonNullable<Awaited<ReturnType<typeof findBagDrop>>>;

// -----
// The passport takes the drop's tag as its order's external ID, held until the
// bag is released (ADR 0031, 0047). A resent open finds the bag taken and leaves
// it, as it may be released by now.
// -----
const takeBag = (tx: Tx, terminal: TerminalRef, orderId: string, drop: TakenDrop) =>
  Effect.gen(function* () {
    if (drop.passportOrderId === orderId) return;
    const { tenantId } = terminal;
    const taken = yield* writeQuery(() => takeBagDrop(tx, tenantId, drop.id, orderId));
    if (!taken) return yield* bagRefused("BAG_DROP_TAKEN", "Another passport has this bag");
    const holder = yield* dbQuery(() => findBagTagHolder(tx, tenantId, drop.bagTag, orderId));
    if (holder !== null)
      return yield* bagRefused("BAG_TAG_TAKEN", `Passport ${holder.number} already has this bag tag`);
    yield* writeQuery(() => setExternalId(tx, tenantId, orderId, drop.bagTag, true));
  });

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
    const bag = yield* requireBag(tx, terminal, body.bagDropId);
    const order = { id, number, customerId: playerId, orderGroupId: null, externalId: null };
    yield* openOrderSvc(deps, tx, terminal, staff, { ...order, orderType: PASSPORT_ORDER_TYPE });
    const passport = { orderId: id, number: passportNumber, paperSerial };
    yield* writeQuery(() => insertPassport(tx, tenantId, passport, { holes, cartNumber, teeTime, caddieId }));
    const opened = yield* getPassportSvc(tx, terminal, id);
    const same = opened.number === passportNumber && opened.paperSerial === paperSerial && opened.playerId === playerId;
    if (!same) return yield* idTaken();
    if (bag !== null) yield* takeBag(tx, terminal, id, bag);
    return opened;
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
export const golfCopySvc = (tx: Tx, terminal: TerminalRef): Effect.Effect<GolfCopy, DbError> =>
  Effect.gen(function* () {
    const { tenantId, storeId } = terminal;
    const caddies = yield* dbQuery(() => listCaddies(tx, tenantId));
    const members = yield* dbQuery(() => listActiveMemberNumbers(tx, tenantId));
    const rows = yield* dbQuery(() => listActivePassports(tx, tenantId, storeId));
    const closed = yield* dbQuery(() => listClosedPassportOrders(tx, tenantId, storeId));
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
    const lostKeySkuId = yield* dbQuery(() => findLostKeySku(tx, tenantId));
    const marked = yield* dbQuery(() => listSkuChargeTypes(tx, tenantId));
    const feeSkus = marked.flatMap(({ skuId, chargeType }) => {
      const fee = RoundFeeTypeSchema.safeParse(chargeType);
      return fee.success ? [{ skuId, chargeType: fee.data }] : [];
    });
    const feeSkuIds = feeSkus.map((each) => each.skuId);
    const passports = yield* withRecords(tx, tenantId, rows, notVoid);
    const bags = yield* listBagDropsSvc(tx, terminal);
    return { passports, bags, caddies, members, closedOrders, lostKeySkuId, feeSkuIds, feeSkus };
  });
