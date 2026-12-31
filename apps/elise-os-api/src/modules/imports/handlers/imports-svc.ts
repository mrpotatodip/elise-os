import { Effect } from "effect";
import { parseBusinessDate } from "@repo/core";
import {
  addPriceRow,
  insertCategory,
  insertProduct,
  insertSku,
  listChannels,
  listCustomerGroups,
  listPriceLists,
  loadImportCatalogue,
  updateProduct,
  updateSku,
} from "@repo/db";

import type { CreateImportBody, ImportResult } from "@repo/contracts";
import type { StaffContext, Tx } from "@repo/db";
import type { PriceRow } from "@repo/pos";

import type { AppDeps } from "#/lib/app-deps";
import { dbQuery, type NotFound, Refused } from "#/lib/effect-runner";
import { priceDataNow } from "#/lib/price-data-now";
import { type WriteError, writeQuery } from "#/lib/write-query";

import { planCatalogue } from "./catalogue-plan";
import { CATALOGUE_COLUMNS } from "./catalogue-row";
import { readImportTable } from "./import-table";
import type { Prices } from "./planned-rows";
import { PRICE_COLUMNS, planPrices } from "./price-plan";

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
    yield* writePriceRows(tx, staff, plan.priceRows);
  });

const writePriceRows = (tx: Tx, staff: StaffContext, rows: readonly PriceRow[]): Effect.Effect<void, WriteError> =>
  Effect.gen(function* () {
    for (const row of rows) {
      const result = yield* writeQuery(() => addPriceRow(tx, staff.tenantId, row));
      if (!("added" in result)) {
        const message = "A price could not be added; preview the file again";
        return yield* new Refused({ status: 409, code: "PRICE_ROW_TIE", message });
      }
    }
  });

const planCatalogueFile = (deps: AppDeps, tx: Tx, staff: StaffContext, csv: string, prices: Prices) =>
  Effect.gen(function* () {
    const lines = yield* readImportTable(csv, CATALOGUE_COLUMNS, ["sku_code", "category", "product"]);
    const catalogue = yield* dbQuery(() => loadImportCatalogue(tx, staff.tenantId));
    const plan = planCatalogue(lines, catalogue, prices, deps.newId);
    return { rows: plan.rows, write: () => writeCatalogue(tx, staff, plan) };
  });

const planPriceFile = (deps: AppDeps, tx: Tx, staff: StaffContext, csv: string, prices: Prices) =>
  Effect.gen(function* () {
    const lines = yield* readImportTable(csv, PRICE_COLUMNS, ["price_list", "sku_code", "price"]);
    const { tenantId } = staff;
    const lists = yield* dbQuery(() => listPriceLists(tx, tenantId));
    const { skus } = yield* dbQuery(() => loadImportCatalogue(tx, tenantId));
    const groups = yield* dbQuery(() => listCustomerGroups(tx, tenantId));
    const channels = yield* dbQuery(() => listChannels(tx, tenantId));
    const plan = planPrices(lines, { lists, skus, groups, channels }, prices, deps.newId);
    return { rows: plan.rows, write: () => writePriceRows(tx, staff, plan.priceRows) };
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
    const { data, date } = yield* priceDataNow(tx, staff, deps.now);
    const prices = { data, today: date, from: parseBusinessDate(body.effectiveFrom) };
    const planFile = body.kind === "prices" ? planPriceFile : planCatalogueFile;
    const plan = yield* planFile(deps, tx, staff, body.csv, prices);
    if (body.mode === "preview") return { applied: false, rows: plan.rows };

    const refused = plan.rows.filter((row) => row.outcome === "refused").length;
    if (refused > 0) {
      const message = `${refused} of ${plan.rows.length} rows are refused, so nothing was written`;
      return yield* new Refused({ status: 422, code: "IMPORT_ROWS_REFUSED", message });
    }
    yield* plan.write();
    return { applied: true, rows: plan.rows };
  });
