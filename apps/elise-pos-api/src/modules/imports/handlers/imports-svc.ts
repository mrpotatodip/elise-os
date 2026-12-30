import { Effect } from "effect";
import { parseBusinessDate } from "@repo/core";
import {
  addPriceRow,
  insertCategory,
  insertProduct,
  insertSku,
  loadImportCatalogue,
  updateProduct,
  updateSku,
} from "@repo/db";

import type { CreateImportBody, ImportResult } from "@repo/contracts";
import type { StaffContext, Tx } from "@repo/db";

import type { AppDeps } from "#/lib/app-deps";
import { dbQuery, type NotFound, Refused } from "#/lib/effect-runner";
import { priceDataNow } from "#/lib/price-data-now";
import { type WriteError, writeQuery } from "#/lib/write-query";

import { planCatalogue } from "./catalogue-plan";
import { CATALOGUE_COLUMNS } from "./catalogue-row";
import { readImportTable } from "./import-table";

const writeCatalogue = (
  tx: Tx,
  staff: StaffContext,
  plan: ReturnType<typeof planCatalogue>,
): Effect.Effect<void, WriteError> =>
  Effect.gen(function* () {
    const { tenantId } = staff;
    for (const category of plan.categories) {
      yield* writeQuery(() => insertCategory(tx, tenantId, category));
    }
    for (const product of plan.products) {
      yield* writeQuery(() => insertProduct(tx, tenantId, product));
    }
    for (const [productId, { changes }] of plan.productChanges) {
      yield* writeQuery(() => updateProduct(tx, tenantId, productId, changes));
    }
    for (const { id, changes } of plan.skuChanges) {
      yield* writeQuery(() => updateSku(tx, tenantId, id, changes));
    }
    for (const sku of plan.skus) {
      yield* writeQuery(() => insertSku(tx, tenantId, sku));
    }
    for (const row of plan.priceRows) {
      const result = yield* writeQuery(() => addPriceRow(tx, tenantId, row));
      if (!("added" in result)) {
        const message = "A price could not be added; preview the file again";
        return yield* new Refused({ status: 409, code: "PRICE_ROW_TIE", message });
      }
    }
  });

// -----
// A preview writes nothing. Applying writes every row or none: a refused row
// stops it before the first write, and a write that fails rolls back the
// request's transaction.
// -----
export const createImportSvc = (
  deps: AppDeps,
  tx: Tx,
  staff: StaffContext,
  body: CreateImportBody,
): Effect.Effect<ImportResult, WriteError | NotFound> =>
  Effect.gen(function* () {
    const lines = yield* readImportTable(body.csv, CATALOGUE_COLUMNS, ["sku_code", "category", "product"]);
    const { data, date } = yield* priceDataNow(tx, staff, deps.now);
    const catalogue = yield* dbQuery(() => loadImportCatalogue(tx, staff.tenantId));
    const prices = { data, today: date, from: parseBusinessDate(body.effectiveFrom) };
    const plan = planCatalogue(lines, catalogue, prices, deps.newId);
    if (body.mode === "preview") return { applied: false, rows: plan.rows };

    const refused = plan.rows.filter((row) => row.outcome === "refused").length;
    if (refused > 0) {
      const message = `${refused} of ${plan.rows.length} rows are refused, so nothing was written`;
      return yield* new Refused({ status: 422, code: "IMPORT_ROWS_REFUSED", message });
    }
    yield* writeCatalogue(tx, staff, plan);
    return { applied: true, rows: plan.rows };
  });
