import { Effect } from "effect";
import { parseId } from "@repo/core";
import { insertPriceList, listPriceLists, updatePriceList } from "@repo/db";

import type { CreatePriceListBody, PriceList, UpdatePriceListBody } from "@repo/contracts";
import type { StaffContext, Tx } from "@repo/db";

import type { AppDeps } from "#/lib/app-deps";
import { type DbError, dbQuery, NotFound } from "#/lib/effect-runner";
import { type WriteError, writeQuery } from "#/lib/write-query";

const toStoreIds = (storeIds: readonly string[] | null) => storeIds?.map((id) => parseId<"Store">(id)) ?? null;

export const listPriceListsSvc = (tx: Tx, staff: StaffContext): Effect.Effect<PriceList[], DbError> =>
  dbQuery(() => listPriceLists(tx, staff.tenantId));

export const createPriceListSvc = (
  tx: Tx,
  staff: StaffContext,
  newId: AppDeps["newId"],
  body: CreatePriceListBody,
): Effect.Effect<PriceList, WriteError> => {
  const list = { id: newId<"PriceList">(), ...body, storeIds: toStoreIds(body.storeIds) };
  return writeQuery(() => insertPriceList(tx, staff.tenantId, list));
};

export const updatePriceListSvc = (
  tx: Tx,
  staff: StaffContext,
  listId: string,
  body: UpdatePriceListBody,
): Effect.Effect<PriceList, WriteError> => {
  const { storeIds, ...rest } = body;
  const change = storeIds === undefined ? rest : { ...rest, storeIds: toStoreIds(storeIds) };
  return Effect.gen(function* () {
    const list = yield* writeQuery(() => updatePriceList(tx, staff.tenantId, listId, change));
    return list ?? (yield* new NotFound());
  });
};
