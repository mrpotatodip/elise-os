import { lockerKeyCheck } from "@repo/golf";
import type { PaymentCheck } from "@repo/pos";

import type { TillOrder } from "./terminal-view.ts";

// -----
// The POS's payment check extension point (ADR 0024). The server asks the same
// module checks.
// -----
const CHECKS: readonly PaymentCheck<TillOrder>[] = [({ passport }) => lockerKeyCheck(passport?.lockerKey ?? null)];

export const paymentRefusalOf = (order: TillOrder) =>
  CHECKS.map((check) => check(order)).find((refusal) => refusal !== null) ?? null;
