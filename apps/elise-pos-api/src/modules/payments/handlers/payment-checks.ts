import { Effect } from "effect";

import type { TerminalRef, Tx } from "@repo/db";
import type { PaymentRefusal } from "@repo/pos";

import type { ApiModule } from "#/lib/api-module";
import type { DbError } from "#/lib/effect-runner";
import { onModules } from "#/lib/require-module";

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
    const on = yield* onModules(tx, terminal.tenantId);
    for (const { manifest, paymentCheck } of modules) {
      if (paymentCheck === undefined || !on.includes(manifest.name)) continue;
      const refusal = yield* paymentCheck(tx, terminal, orderId);
      if (refusal !== null) return refusal;
    }
    return null;
  });
