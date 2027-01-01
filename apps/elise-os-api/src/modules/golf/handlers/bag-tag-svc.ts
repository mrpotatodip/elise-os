import { Effect } from "effect";
import { findBagTagHolder, findPassport, setExternalId } from "@repo/db";

import type { Passport, SetBagTagBody } from "@repo/contracts";
import type { TerminalRef, Tx } from "@repo/db";

import { dbQuery, NotFound, Refused } from "#/lib/effect-runner";
import type { WriteError } from "#/lib/write-query";

import { writeQuery } from "./golf-write-query";
import { getPassportSvc } from "./passport-svc";

// -----
// The holder is looked up so the refusal can name it (ADR 0031). The unique
// index still decides two sent at once.
// -----
export const setBagTagSvc = (
  tx: Tx,
  terminal: TerminalRef,
  orderId: string,
  { bagTag }: SetBagTagBody,
): Effect.Effect<Passport, WriteError> =>
  Effect.gen(function* () {
    const { tenantId, storeId } = terminal;
    const passport = yield* dbQuery(() => findPassport(tx, tenantId, storeId, orderId));
    if (passport === null) return yield* new NotFound();
    const holder = yield* dbQuery(() => findBagTagHolder(tx, tenantId, bagTag, orderId));
    if (holder !== null) {
      const message = `Passport ${holder.number} already has this bag tag`;
      return yield* new Refused({ status: 409, code: "BAG_TAG_TAKEN", message });
    }
    const underway = passport.state === "checked_in" || passport.state === "started";
    const held = passport.bag === "held" || (passport.bag === "none" && underway);
    yield* writeQuery(() => setExternalId(tx, tenantId, orderId, bagTag, held));
    return yield* getPassportSvc(tx, terminal, orderId);
  });
