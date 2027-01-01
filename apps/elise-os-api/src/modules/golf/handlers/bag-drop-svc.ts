import { Effect } from "effect";
import { findBagDrop, findBagTagHolder, insertBagDrop, listHeldBagDrops } from "@repo/db";

import type { BagDrop, DropBagBody } from "@repo/contracts";
import type { StaffContext, TerminalRef, Tx } from "@repo/db";

import type { AppDeps } from "#/lib/app-deps";
import { type DbError, dbQuery, Refused } from "#/lib/effect-runner";
import type { WriteError } from "#/lib/write-query";

import { writeQuery } from "./golf-write-query";

export const toBagDrop = (row: Awaited<ReturnType<typeof listHeldBagDrops>>[number]): BagDrop => {
  const { id, bagTag, clubs, takenBy, takenAt, passportOrderId } = row;
  return { id, bagTag, clubs, takenBy, takenAt: takenAt.toISOString(), passportOrderId };
};

export const listBagDropsSvc = (tx: Tx, terminal: TerminalRef): Effect.Effect<BagDrop[], DbError> =>
  Effect.gen(function* () {
    const rows = yield* dbQuery(() => listHeldBagDrops(tx, terminal.tenantId, terminal.storeId));
    return rows.map(toBagDrop);
  });

const refuse = (code: string, message: string) => new Refused({ status: 409, code, message });

// -----
// A tag a passport holds is refused by name here. One that another bag drop
// holds is refused by the unique index, which also decides two sent at once.
// -----
export const dropBagSvc = (
  deps: AppDeps,
  tx: Tx,
  terminal: TerminalRef,
  staff: StaffContext,
  { id, bagTag, clubs }: DropBagBody,
): Effect.Effect<BagDrop, WriteError> =>
  Effect.gen(function* () {
    const { tenantId, storeId } = terminal;
    const holder = yield* dbQuery(() => findBagTagHolder(tx, tenantId, bagTag, id));
    const sent = yield* dbQuery(() => findBagDrop(tx, tenantId, id));
    if (sent === null && holder !== null) {
      return yield* refuse("BAG_TAG_TAKEN", `Passport ${holder.number} already has this bag tag`);
    }
    const drop = { id, storeId, bagTag, clubs, takenBy: staff.staffId, takenAt: new Date(deps.now()) };
    yield* writeQuery(() => insertBagDrop(tx, tenantId, drop));
    const kept = yield* dbQuery(() => findBagDrop(tx, tenantId, id));
    if (kept?.storeId !== storeId || kept.bagTag !== bagTag || kept.clubs !== clubs) {
      return yield* refuse("BAG_DROP_ID_TAKEN", "A bag drop has this ID");
    }
    return toBagDrop(kept);
  });
