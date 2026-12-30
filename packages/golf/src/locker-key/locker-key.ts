import type { PaymentCheck } from "@repo/pos";

export type LockerKeyStatus = "out" | "returned" | "lost";

export type LoanedKey = { readonly number: string; readonly status: LockerKeyStatus };

// -----
// An order with a locker key out cannot be paid (ADR 0025).
// -----
export const lockerKeyCheck: PaymentCheck<LoanedKey | null> = (key) =>
  key?.status === "out"
    ? { code: "LOCKER_KEY_OUT", message: `Locker key ${key.number} is out: take it back or mark it lost` }
    : null;
