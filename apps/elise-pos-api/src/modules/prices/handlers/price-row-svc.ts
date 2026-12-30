import { Effect } from "effect";
import { parseBusinessDate, parseId } from "@repo/core";
import { addPriceRow } from "@repo/db";

import type { CreatePriceRowBody, PriceRow } from "@repo/contracts";
import type { StaffContext, Tx } from "@repo/db";

import type { AppDeps } from "#/lib/app-deps";
import { NotFound, Refused } from "#/lib/effect-runner";
import { type WriteError, writeQuery } from "#/lib/write-query";

export const createPriceRowSvc = (
  tx: Tx,
  staff: StaffContext,
  newId: AppDeps["newId"],
  body: CreatePriceRowBody & { priceListId: string },
): Effect.Effect<PriceRow, WriteError> => {
  const row = {
    id: newId<"PriceRow">(),
    priceListId: parseId<"PriceList">(body.priceListId),
    skuId: parseId<"Sku">(body.skuId),
    price: body.price,
    effectiveFrom: parseBusinessDate(body.effectiveFrom),
    customerGroupId: body.customerGroupId === null ? null : parseId<"CustomerGroup">(body.customerGroupId),
    channelId: body.channelId === null ? null : parseId<"Channel">(body.channelId),
  };
  return Effect.gen(function* () {
    const result = yield* writeQuery(() => addPriceRow(tx, staff.tenantId, row));
    if ("added" in result) return result.added;
    if (result.refused === "unknown_price_list") return yield* new NotFound();
    const message = `Another row of this list, ${result.tiesWith}, could match the same sale`;
    return yield* new Refused({ status: 409, code: "PRICE_ROW_TIE", message });
  });
};
