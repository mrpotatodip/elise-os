import { Effect } from "effect";
import { parseId } from "@repo/core";
import { findOrderGroup, insertOrderGroup } from "@repo/db";

import type { CreateOrderGroupBody, OrderGroup } from "@repo/contracts";
import type { TerminalRef, Tx } from "@repo/db";

import { dbQuery, Refused } from "#/lib/effect-runner";
import { type WriteError, writeQuery } from "#/lib/write-query";

export const createOrderGroupSvc = (
  tx: Tx,
  terminal: TerminalRef,
  body: CreateOrderGroupBody,
): Effect.Effect<OrderGroup, WriteError> =>
  Effect.gen(function* () {
    const { tenantId, storeId } = terminal;
    const group = { ...body, id: parseId<"OrderGroup">(body.id), storeId };
    yield* writeQuery(() => insertOrderGroup(tx, tenantId, group));
    const made = yield* dbQuery(() => findOrderGroup(tx, tenantId, storeId, body.id));
    if (made === null) {
      const message = "An order group has this ID";
      return yield* new Refused({ status: 409, code: "ORDER_GROUP_ID_TAKEN", message });
    }
    return made;
  });
