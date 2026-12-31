import { Effect } from "effect";

import type { TerminalRef, Tx } from "@repo/db";
import type { PaymentRefusal } from "@repo/pos";

import type { ApiModule } from "#/lib/api-module";
import type { DbError } from "#/lib/effect-runner";
import { modulesOn } from "#/lib/require-module";

// -----
// The POS's payment check extension point (ADR 0024): each module that is on may
// refuse payment of an order. The first refusal answers.
// -----
export const paymentRefusalSvc = (
  modules: readonly ApiModule[],
  tx: Tx,
  terminal: TerminalRef,
  orderId: string,
): Effect.Effect<PaymentRefusal | null, DbError> =>
  Effect.gen(function* () {
    for (const { paymentCheck } of yield* modulesOn(modules, tx, terminal.tenantId)) {
      if (paymentCheck === undefined) continue;
      const refusal = yield* paymentCheck(tx, terminal, orderId);
      if (refusal !== null) return refusal;
    }
    return null;
  });
