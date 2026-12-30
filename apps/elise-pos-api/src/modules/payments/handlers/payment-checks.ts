import { Effect } from "effect";

import type { TerminalRef, Tx } from "@repo/db";
import type { PaymentRefusal } from "@repo/pos";

import type { DbError } from "#/lib/effect-runner";
import { lockerKeyRefusalSvc } from "#/modules/golf/handlers";

type ModuleCheck = (tx: Tx, terminal: TerminalRef, orderId: string) => Effect.Effect<PaymentRefusal | null, DbError>;

// -----
// The POS's payment check extension point (ADR 0024): each module that may
// refuse payment of an order adds its check here.
// -----
const CHECKS: readonly ModuleCheck[] = [lockerKeyRefusalSvc];

export const paymentRefusalSvc = (
  tx: Tx,
  terminal: TerminalRef,
  orderId: string,
): Effect.Effect<PaymentRefusal | null, DbError> =>
  Effect.gen(function* () {
    for (const check of CHECKS) {
      const refusal = yield* check(tx, terminal, orderId);
      if (refusal !== null) return refusal;
    }
    return null;
  });
