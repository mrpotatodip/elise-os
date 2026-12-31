import { Effect } from "effect";
import { insertTenderType, listTenderTypes } from "@repo/db";

import type { CreateTenderTypeBody, TenderType } from "@repo/contracts";
import type { Tx } from "@repo/db";
import type { Id } from "@repo/core";

import type { AppDeps } from "#/lib/app-deps";
import { type DbError, dbQuery } from "#/lib/effect-runner";
import { type WriteError, writeQuery } from "#/lib/write-query";

export const listTenderTypesSvc = (tx: Tx, tenantId: Id<"Tenant">): Effect.Effect<TenderType[], DbError> =>
  dbQuery(() => listTenderTypes(tx, tenantId));

export const createTenderTypeSvc = (
  tx: Tx,
  tenantId: Id<"Tenant">,
  newId: AppDeps["newId"],
  body: CreateTenderTypeBody,
): Effect.Effect<TenderType, WriteError> => {
  const tenderType = { id: newId<"TenderType">(), ...body };
  return writeQuery(() => insertTenderType(tx, tenantId, tenderType)).pipe(Effect.as(tenderType));
};
