import { Effect } from "effect";

import type { CloseLockerKeyBody, LockerKeyParam, Passport } from "@repo/contracts";
import type { StaffContext, TerminalRef, Tx } from "@repo/db";

import type { AppDeps } from "#/lib/app-deps";
import type { WriteError } from "#/lib/write-query";
import { addOrderLineSvc } from "#/modules/orders/handlers/lines-svc";

import { loseLockerKeySvc, lostKeySkuSvc, returnLockerKeySvc } from "./locker-key-svc";
import { getPassportSvc } from "./passport-svc";

// -----
// Online the server prices the lost-key charge. A queued one keeps the price
// the device showed.
// -----
export const closeLockerKeyOnlineSvc = (
  deps: AppDeps,
  tx: Tx,
  terminal: TerminalRef,
  staff: StaffContext,
  { orderId, loanId }: LockerKeyParam,
  body: CloseLockerKeyBody,
): Effect.Effect<Passport, WriteError> =>
  Effect.gen(function* () {
    if (body.status === "returned") {
      yield* returnLockerKeySvc(deps, tx, terminal, staff, orderId, loanId);
    } else {
      const { lineId: id, priceDataVersion } = body;
      const charge = Effect.gen(function* () {
        const skuId = yield* lostKeySkuSvc(tx, terminal);
        const line = { id, skuId, quantity: 1, modifiers: [], priceDataVersion };
        yield* addOrderLineSvc(deps, tx, terminal, staff, orderId, line);
        return [];
      });
      yield* loseLockerKeySvc(deps, tx, terminal, staff, orderId, loanId, charge);
    }
    return yield* getPassportSvc(tx, terminal, orderId);
  });
