import { Effect } from "effect";
import { listSkuChargeTypes, setSkuChargeType } from "@repo/db";

import type { SkuChargeType, SkuChargeTypeBody } from "@repo/contracts";
import type { StaffContext, Tx } from "@repo/db";

import { type DbError, dbQuery } from "#/lib/effect-runner";
import type { WriteError } from "#/lib/write-query";

import { writeQuery } from "./golf-write-query";

export const listSkuChargeTypesSvc = (tx: Tx, staff: StaffContext): Effect.Effect<SkuChargeType[], DbError> =>
  dbQuery(() => listSkuChargeTypes(tx, staff.tenantId));

export const setSkuChargeTypeSvc = (
  tx: Tx,
  staff: StaffContext,
  skuId: string,
  { chargeType }: SkuChargeTypeBody,
): Effect.Effect<SkuChargeType, WriteError> =>
  Effect.as(
    writeQuery(() => setSkuChargeType(tx, staff.tenantId, skuId, chargeType)),
    { skuId, chargeType },
  );
