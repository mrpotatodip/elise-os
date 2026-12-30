import { Effect } from "effect";
import {
  closeLockerKey,
  findLockerKey,
  findLostKeySku,
  findOrder,
  findPassport,
  insertLockerKey,
  isModuleOn,
  listLockerKeys,
  lockOrder,
  setSkuChargeType,
} from "@repo/db";
import { lockerKeyCheck } from "@repo/golf";

import type { LendLockerKeyBody, SkuChargeType, SkuChargeTypeBody } from "@repo/contracts";
import type { StaffContext, TerminalRef, Tx } from "@repo/db";
import type { PaymentRefusal } from "@repo/pos";

import type { AppDeps } from "#/lib/app-deps";
import { type DbError, dbQuery, NotFound, Refused } from "#/lib/effect-runner";
import { type WriteError, writeQuery } from "#/lib/write-query";

const refuse = (code: string, message: string) => new Refused({ status: 409, code, message });

// -----
// The order stays locked, so a key is never lent or closed while the order is
// being paid.
// -----
const lockPassport = (tx: Tx, { tenantId, storeId }: TerminalRef, orderId: string) =>
  Effect.gen(function* () {
    const passport = yield* dbQuery(() => findPassport(tx, tenantId, storeId, orderId));
    if (passport === null) return yield* new NotFound();
    yield* dbQuery(() => lockOrder(tx, tenantId, storeId, orderId));
  });

export const lendLockerKeySvc = (
  deps: AppDeps,
  tx: Tx,
  terminal: TerminalRef,
  staff: StaffContext,
  orderId: string,
  { id, keyNumber }: LendLockerKeyBody,
): Effect.Effect<void, WriteError> =>
  Effect.gen(function* () {
    const { tenantId } = terminal;
    yield* lockPassport(tx, terminal, orderId);
    const loan = { id, orderId, keyNumber, issuedBy: staff.staffId, issuedAt: new Date(deps.now()) };
    yield* writeQuery(() => insertLockerKey(tx, tenantId, loan));
    const lent = yield* dbQuery(() => findLockerKey(tx, tenantId, id));
    if (lent?.orderId !== orderId || lent.keyNumber !== keyNumber) {
      return yield* refuse("LOCKER_KEY_ID_TAKEN", "A locker key loan has this ID");
    }
  });

const findLoan = (tx: Tx, terminal: TerminalRef, orderId: string, loanId: string) =>
  Effect.gen(function* () {
    yield* lockPassport(tx, terminal, orderId);
    const loan = yield* dbQuery(() => findLockerKey(tx, terminal.tenantId, loanId));
    return loan === null || loan.orderId !== orderId ? yield* new NotFound() : loan;
  });

const close = (
  deps: AppDeps,
  tx: Tx,
  terminal: TerminalRef,
  staff: StaffContext,
  loanId: string,
  status: "returned" | "lost",
) => {
  const closing = { status, closedBy: staff.staffId, closedAt: new Date(deps.now()) };
  return writeQuery(() => closeLockerKey(tx, terminal.tenantId, loanId, closing));
};

export const returnLockerKeySvc = (
  deps: AppDeps,
  tx: Tx,
  terminal: TerminalRef,
  staff: StaffContext,
  orderId: string,
  loanId: string,
): Effect.Effect<void, WriteError> =>
  Effect.gen(function* () {
    const loan = yield* findLoan(tx, terminal, orderId, loanId);
    if (loan.status === "lost") return yield* refuse("LOCKER_KEY_LOST", "This key was marked lost and charged");
    if (loan.status === "out") yield* close(deps, tx, terminal, staff, loanId, "returned");
  });

// -----
// `charge` sells the lost-key SKU. It runs only when the key goes from out to
// lost, so a resend charges nothing.
// -----
export const loseLockerKeySvc = (
  deps: AppDeps,
  tx: Tx,
  terminal: TerminalRef,
  staff: StaffContext,
  orderId: string,
  loanId: string,
  charge: Effect.Effect<string[], WriteError>,
): Effect.Effect<string[], WriteError> =>
  Effect.gen(function* () {
    const loan = yield* findLoan(tx, terminal, orderId, loanId);
    if (loan.status === "returned") return yield* refuse("LOCKER_KEY_RETURNED", "This key was already returned");
    if (loan.status === "lost") return [];
    yield* close(deps, tx, terminal, staff, loanId, "lost");
    return yield* charge;
  });

export const lostKeySkuSvc = (tx: Tx, terminal: TerminalRef): Effect.Effect<string, DbError | Refused> =>
  Effect.gen(function* () {
    const skuId = yield* dbQuery(() => findLostKeySku(tx, terminal.tenantId));
    return skuId ?? (yield* refuse("NO_LOST_KEY_SKU", "Ask a manager to choose the lost-key SKU"));
  });

// -----
// The order, then each order it is linked to, back to the first.
// -----
const linkedChain = (tx: Tx, { tenantId, storeId }: TerminalRef, orderId: string) =>
  Effect.gen(function* () {
    const chain = [orderId];
    for (const id of chain) {
      const order = yield* dbQuery(() => findOrder(tx, tenantId, storeId, id));
      if (order !== null && order.linkedOrderId !== null) chain.push(order.linkedOrderId);
    }
    return chain;
  });

// -----
// Golf's payment check (ADR 0024). A key lent on a passport blocks its linked
// orders too. A tenant with golf off is never blocked.
// -----
export const lockerKeyRefusalSvc = (
  tx: Tx,
  terminal: TerminalRef,
  orderId: string,
): Effect.Effect<PaymentRefusal | null, DbError> =>
  Effect.gen(function* () {
    const { tenantId } = terminal;
    if (!(yield* dbQuery(() => isModuleOn(tx, tenantId, "golf")))) return null;
    const chain = yield* linkedChain(tx, terminal, orderId);
    const [key] = yield* dbQuery(() => listLockerKeys(tx, tenantId, chain));
    return lockerKeyCheck(key === undefined ? null : { number: key.keyNumber, status: key.status });
  });

export const setSkuChargeTypeSvc = (
  tx: Tx,
  staff: StaffContext,
  skuId: string,
  { chargeType }: SkuChargeTypeBody,
): Effect.Effect<SkuChargeType, WriteError> =>
  Effect.as(
    writeQuery(() => setSkuChargeType(tx, staff.tenantId, skuId, chargeType)),
    { skuId, chargeType },
  );
