import { Effect } from "effect";
import { checkSale, type SaleRefusal, settleOrder } from "@repo/pos";

import type { CreatePaymentBody } from "@repo/contracts";
import type { findTenderType, TerminalRef, Tx } from "@repo/db";

import type { ApiModule } from "#/lib/api-module";
import { type DbError, NotFound, Refused } from "#/lib/effect-runner";
import { lockOrderCharges, orderIdsInLockOrder } from "#/lib/order-charges";

import { paymentRefusalSvc } from "./payment-checks";

export type SaleBody = Extract<CreatePaymentBody, { kind: "sale" }>;
export type TenderRow = NonNullable<Awaited<ReturnType<typeof findTenderType>>>;

const REFUSALS = {
  unbalanced: { code: "PAYMENT_UNBALANCED", message: "A sale's amount equals its allocations" },
  allocation_repeated: { code: "ALLOCATION_REPEATED", message: "A payment names an order once for each kind" },
  reference_required: { code: "REFERENCE_REQUIRED", message: "This tender needs a reference" },
  tips_not_taken: { code: "TIPS_NOT_TAKEN", message: "This tender takes no tips" },
  tendered_short: { code: "TENDERED_SHORT", message: "Less was tendered than the amount" },
  no_change_given: { code: "NO_CHANGE_GIVEN", message: "This tender gives no change" },
} satisfies Record<SaleRefusal, { code: string; message: string }>;

export const checkTender = (tender: TenderRow, body: SaleBody) => {
  const checked = checkSale({
    tender,
    amount: body.amount,
    tendered: body.tendered ?? null,
    reference: body.reference ?? null,
    allocations: body.allocations,
  });
  return checked.refusal === null
    ? Effect.succeed(checked)
    : Effect.fail(new Refused({ status: 422, ...REFUSALS[checked.refusal] }));
};

// -----
// Returns what each order's status becomes.
// -----
export const settleOrders = (
  modules: readonly ApiModule[],
  tx: Tx,
  terminal: TerminalRef,
  { allocations }: SaleBody,
): Effect.Effect<Map<string, "open" | "paid">, DbError | NotFound | Refused> =>
  Effect.gen(function* () {
    const settled = new Map<string, "open" | "paid">();
    for (const orderId of orderIdsInLockOrder(allocations)) {
      const locked = yield* lockOrderCharges(tx, terminal, orderId);
      if (locked === null) return yield* new NotFound();
      const { order, total, paid } = locked;
      if (order.status !== "open") {
        const message = "A paid or void order takes no payment";
        return yield* new Refused({ status: 409, code: "ORDER_CLOSED", message });
      }
      const blocked = yield* paymentRefusalSvc(modules, tx, terminal, orderId);
      if (blocked !== null) return yield* new Refused({ status: 409, ...blocked });
      const mine = allocations.filter((allocation) => allocation.orderId === orderId);
      if (mine.some((allocation) => allocation.version !== order.version)) {
        const message = "This order changed since the device read it";
        return yield* new Refused({ status: 409, code: "ORDER_VERSION_STALE", message });
      }
      const charges = mine.find((allocation) => allocation.kind === "charge")?.amount ?? 0;
      const status = settleOrder(total, paid, charges);
      if (status === "over") {
        const message = "An order's charges never pass its total";
        return yield* new Refused({ status: 409, code: "CHARGE_OVER_TOTAL", message });
      }
      settled.set(orderId, status);
    }
    return settled;
  });
