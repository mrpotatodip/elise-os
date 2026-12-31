import { Effect } from "effect";
import { parseId } from "@repo/core";
import { advanceOrder, findPayment, findTenderType, insertPayment, lockOpenShift } from "@repo/db";

import type { CreatePaymentBody, Payment } from "@repo/contracts";
import type { NewAllocation, NewPayment, StaffContext, TerminalRef, Tx } from "@repo/db";

import type { AppDeps } from "#/lib/app-deps";
import { dbQuery, NotFound, Refused } from "#/lib/effect-runner";
import { type WriteError, writeQuery } from "#/lib/write-query";

import { readPayment } from "./payment-reads";
import { checkTender, type SaleBody, settleOrders, type TenderRow } from "./sale-checks";

type Money = Pick<NewPayment, "tendered" | "change" | "reason" | "payeeCategory">;

type Recorded = {
  readonly money: Money;
  readonly allocations: readonly NewAllocation[];
  readonly settled: ReadonlyMap<string, "open" | "paid">;
};

const recordSale = (
  modules: AppDeps["modules"],
  tx: Tx,
  terminal: TerminalRef,
  tender: TenderRow,
  body: SaleBody,
): Effect.Effect<Recorded, WriteError> =>
  Effect.gen(function* () {
    const { tendered, change } = yield* checkTender(tender, body);
    const settled = yield* settleOrders(modules, tx, terminal, body);
    const allocations = body.allocations.map(({ orderId, kind, amount }) => ({ orderId, kind, amount }));
    return { money: { tendered, change }, allocations, settled };
  });

export const recordCashMovement = (
  tender: TenderRow,
  { reason, payeeCategory }: Exclude<CreatePaymentBody, SaleBody>,
): Effect.Effect<Recorded, Refused> => {
  if (tender.kind !== "cash") {
    const message = "Cash goes in and out of the drawer on a cash tender";
    return Effect.fail(new Refused({ status: 422, code: "NOT_A_CASH_TENDER", message }));
  }
  return Effect.succeed({ money: { reason, payeeCategory }, allocations: [], settled: new Map() });
};

const findOwnPayment = (tx: Tx, terminal: TerminalRef, paymentId: string) =>
  dbQuery(() => findPayment(tx, terminal.tenantId, paymentId));

// -----
// The open shift is locked first, so a close cannot count the drawer while this
// payment is being written.
// -----
export const createPaymentSvc = (
  deps: AppDeps,
  tx: Tx,
  terminal: TerminalRef,
  staff: StaffContext,
  body: CreatePaymentBody,
): Effect.Effect<Payment, WriteError> =>
  Effect.gen(function* () {
    const { tenantId } = terminal;
    const shiftId = yield* dbQuery(() => lockOpenShift(tx, tenantId, terminal.id));
    const sent = yield* findOwnPayment(tx, terminal, body.id);
    if (sent !== null) {
      if (sent.terminalId === terminal.id) return yield* readPayment(tx, terminal, sent);
      return yield* new Refused({ status: 409, code: "PAYMENT_ID_TAKEN", message: "A payment has this ID" });
    }
    if (shiftId === null) {
      return yield* new Refused({ status: 409, code: "NO_OPEN_SHIFT", message: "This terminal has no open shift" });
    }
    const tender = yield* dbQuery(() => findTenderType(tx, tenantId, body.tenderTypeId));
    if (tender === null) return yield* new NotFound();
    const { money, allocations, settled } =
      body.kind === "sale"
        ? yield* recordSale(deps.modules, tx, terminal, tender, body)
        : yield* recordCashMovement(tender, body);
    const payment = {
      id: parseId<"Payment">(body.id),
      storeId: terminal.storeId,
      terminalId: terminal.id,
      shiftId,
      kind: body.kind,
      tenderTypeId: tender.id,
      amount: body.amount,
      reference: body.reference ?? null,
      enteredBy: staff.staffId,
      occurredAt: new Date(deps.now()),
      ...money,
    };
    yield* writeQuery(() => insertPayment(tx, tenantId, payment, allocations));
    for (const [orderId, status] of settled) {
      yield* dbQuery(() => advanceOrder(tx, tenantId, orderId, status));
    }
    const recorded = yield* findOwnPayment(tx, terminal, body.id);
    if (recorded === null) return yield* new NotFound();
    return yield* readPayment(tx, terminal, recorded);
  });
