import { Effect } from "effect";
import { parseId } from "@repo/core";
import {
  advanceOrder,
  findOpenShift,
  findPayment,
  findShift,
  findTenderType,
  insertPayment,
  insertStoreCredit,
  lockOpenShift,
} from "@repo/db";
import { type OrderDue, settleOrder, splitUnallocatable, type SplitPayment } from "@repo/pos";

import type { SyncCommand } from "@repo/contracts";
import type { NewPayment, StaffContext, TerminalRef, Tx } from "@repo/db";

import type { AppDeps } from "#/lib/app-deps";
import { type DbError, dbQuery, NotFound, Refused } from "#/lib/effect-runner";
import { lockOrderCharges, orderIdsInLockOrder } from "#/lib/order-charges";
import { newPairingCode } from "#/lib/secret-token";
import { type WriteError, writeQuery } from "#/lib/write-query";
import { paymentRefusalSvc } from "#/modules/payments/handlers/payment-checks";
import { recordCashMovement } from "#/modules/payments/handlers/payments-svc";
import { checkTender, type SaleBody, type TenderRow } from "#/modules/payments/handlers/sale-checks";

type PaymentCommand = Extract<SyncCommand, { type: "payment.record" }>;
type Due = OrderDue & { readonly total: number; readonly paid: number };

const refuse = (code: string, message: string) => new Refused({ status: 409, code, message });

// -----
// The payment's shift is the one the device named. A shift the server does not
// have, because opening it was refused, is replaced by the terminal's open one.
// -----
const shiftFor = (tx: Tx, terminal: TerminalRef, shiftId: string) =>
  Effect.gen(function* () {
    const { tenantId, id: terminalId } = terminal;
    yield* dbQuery(() => lockOpenShift(tx, tenantId, terminalId));
    const named = yield* dbQuery(() => findShift(tx, tenantId, terminalId, shiftId));
    if (named !== null) return { shiftId: named.id, flags: named.close === null ? [] : ["SHIFT_CLOSED"] };
    const open = yield* dbQuery(() => findOpenShift(tx, tenantId, terminalId));
    if (open === null) return yield* refuse("NO_OPEN_SHIFT", "This terminal has no open shift");
    return { shiftId: open.id, flags: ["SHIFT_MISSING"] };
  });

// -----
// A device's order version is not checked: the money is already taken, so it
// goes as far as the order still takes it. An order a module refuses payment of
// takes none, and `blocked` names why.
// -----
const ordersDue = (modules: AppDeps["modules"], tx: Tx, terminal: TerminalRef, { allocations }: SaleBody) =>
  Effect.gen(function* () {
    const orders = new Map<string, Due>();
    const blocked = new Set<string>();
    for (const orderId of orderIdsInLockOrder(allocations)) {
      const locked = yield* lockOrderCharges(tx, terminal, orderId);
      if (locked === null) continue;
      const { order, total, paid } = locked;
      const refusal = order.status === "open" ? yield* paymentRefusalSvc(modules, tx, terminal, orderId) : null;
      if (refusal !== null) blocked.add(refusal.code);
      const due = order.status === "open" && refusal === null ? total - paid : null;
      orders.set(orderId, { total, paid, due, holderId: order.customerId });
    }
    return { orders, blocked: [...blocked] };
  });

const advanceAllocated = (
  tx: Tx,
  tenantId: TerminalRef["tenantId"],
  orders: Map<string, Due>,
  kept: SplitPayment["kept"],
) =>
  Effect.gen(function* () {
    for (const [orderId, order] of orders) {
      if (!kept.some((allocation) => allocation.orderId === orderId)) continue;
      const charge = kept.find((allocation) => allocation.orderId === orderId && allocation.kind === "charge");
      const status = settleOrder(order.total, order.paid, charge?.amount ?? 0);
      yield* dbQuery(() => advanceOrder(tx, tenantId, orderId, status === "paid" ? "paid" : "open"));
    }
  });

const issueCredits = (
  deps: AppDeps,
  tx: Tx,
  terminal: TerminalRef,
  paymentId: string,
  credits: SplitPayment["credits"],
) =>
  Effect.gen(function* () {
    const at = new Date(deps.now());
    for (const { holderId, amount } of credits) {
      const id = deps.newId<"StoreCredit">();
      const credit = { id, code: newPairingCode(), holderId, source: "overpayment" as const, issuedAt: at };
      const movement = {
        id: deps.newId<"StoreCreditMovement">(),
        storeCreditId: id,
        paymentId,
        kind: "issue" as const,
        amount,
        occurredAt: at,
      };
      yield* writeQuery(() => insertStoreCredit(tx, terminal.tenantId, credit, movement));
    }
  });

type Base = Omit<NewPayment, "id" | "kind" | "amount" | "tendered" | "change">;

// -----
// What can be allocated is a sale. The rest is a deposit, issued as store
// credit, so each payment's amount equals its allocations plus its movements.
// -----
const recordSale = (
  deps: AppDeps,
  tx: Tx,
  terminal: TerminalRef,
  tender: TenderRow,
  body: SaleBody,
  base: Base,
): Effect.Effect<string[], WriteError> =>
  Effect.gen(function* () {
    const { tenantId } = terminal;
    const { tendered, change } = yield* checkTender(tender, body);
    const { orders, blocked } = yield* ordersDue(deps.modules, tx, terminal, body);
    const { kept, credits } = splitUnallocatable(body.allocations, orders);
    const excess = credits.reduce((sum, credit) => sum + credit.amount, 0);
    const amount = body.amount - excess;
    const id = parseId<"Payment">(body.id);
    if (amount > 0) {
      const sale = { ...base, id, kind: "sale" as const, amount, tendered: tendered - excess, change };
      const allocations = kept.map(({ orderId, kind, amount: part }) => ({ orderId, kind, amount: part }));
      yield* writeQuery(() => insertPayment(tx, tenantId, sale, allocations));
    }
    yield* advanceAllocated(tx, tenantId, orders, kept);
    if (excess === 0) return [];
    const whole = amount === 0;
    const deposit = {
      ...base,
      id: whole ? id : deps.newId<"Payment">(),
      kind: "deposit" as const,
      amount: excess,
      tendered: whole ? tendered : excess,
      change: whole ? change : 0,
    };
    yield* writeQuery(() => insertPayment(tx, tenantId, deposit, []));
    yield* issueCredits(deps, tx, terminal, deposit.id, credits);
    return [...blocked, "PAYMENT_UNALLOCATED"];
  });

export const recordQueuedPaymentSvc = (
  deps: AppDeps,
  tx: Tx,
  terminal: TerminalRef,
  staff: StaffContext,
  { shiftId: named, body }: PaymentCommand,
): Effect.Effect<string[], WriteError | DbError> =>
  Effect.gen(function* () {
    const { tenantId } = terminal;
    const sent = yield* dbQuery(() => findPayment(tx, tenantId, body.id));
    if (sent !== null) {
      if (sent.terminalId === terminal.id) return [];
      return yield* refuse("PAYMENT_ID_TAKEN", "A payment has this ID");
    }
    const { shiftId, flags } = yield* shiftFor(tx, terminal, named);
    const tender = yield* dbQuery(() => findTenderType(tx, tenantId, body.tenderTypeId));
    if (tender === null) return yield* new NotFound();
    const base = {
      storeId: terminal.storeId,
      terminalId: terminal.id,
      shiftId,
      tenderTypeId: tender.id,
      reference: body.reference ?? null,
      enteredBy: staff.staffId,
      occurredAt: new Date(deps.now()),
    };
    if (body.kind === "sale") return [...flags, ...(yield* recordSale(deps, tx, terminal, tender, body, base))];
    const { money } = yield* recordCashMovement(tender, body);
    const movement = {
      ...base,
      ...money,
      id: parseId<"Payment">(body.id),
      kind: body.kind,
      amount: body.amount,
    };
    yield* writeQuery(() => insertPayment(tx, tenantId, movement, []));
    return flags;
  });
