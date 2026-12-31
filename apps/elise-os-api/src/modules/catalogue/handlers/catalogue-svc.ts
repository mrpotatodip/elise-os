import { Effect } from "effect";
import {
  findModifierGroup,
  findProduct,
  insertCategory,
  insertModifierGroup,
  insertProduct,
  insertSku,
  insertTaxClass,
  offerModifierGroup,
  listCategories,
  listModifierGroups,
  listProducts,
  listTaxClasses,
  updateProduct,
  updateSku,
} from "@repo/db";
import { parseId } from "@repo/core";
import { catchAllStandardPrice } from "@repo/pos";

import type {
  Category,
  CreateCategoryBody,
  CreateModifierGroupBody,
  CreateProductBody,
  CreateSkuBody,
  CreateTaxClassBody,
  ModifierGroup,
  Product,
  ProductModifierGroup,
  Sku,
  TaxClass,
  ProductListItem,
  ProductQuery,
  UpdateProductBody,
  UpdateSkuBody,
} from "@repo/contracts";
import type { StaffContext, Tx } from "@repo/db";

import type { AppDeps } from "#/lib/app-deps";
import { type DbError, dbQuery, NotFound } from "#/lib/effect-runner";
import { priceDataNow } from "#/lib/price-data-now";
import { type WriteError, writeQuery } from "#/lib/write-query";

export const createCategorySvc = (
  tx: Tx,
  staff: StaffContext,
  newId: AppDeps["newId"],
  body: CreateCategoryBody,
): Effect.Effect<Category, WriteError> => {
  const category = { id: newId<"Category">(), ...body };
  return writeQuery(() => insertCategory(tx, staff.tenantId, category)).pipe(Effect.as(category));
};

export const createTaxClassSvc = (
  tx: Tx,
  staff: StaffContext,
  newId: AppDeps["newId"],
  body: CreateTaxClassBody,
): Effect.Effect<TaxClass, WriteError> => {
  const taxClass = { id: newId<"TaxClass">(), ...body };
  return writeQuery(() => insertTaxClass(tx, staff.tenantId, taxClass)).pipe(Effect.as(taxClass));
};

export const createProductSvc = (
  tx: Tx,
  staff: StaffContext,
  newId: AppDeps["newId"],
  body: CreateProductBody,
): Effect.Effect<Product, WriteError> => {
  const product = { id: newId<"Product">(), ...body };
  const created = { ...product, archived: false, skus: [], modifierGroupIds: [] };
  return writeQuery(() => insertProduct(tx, staff.tenantId, product)).pipe(Effect.as(created));
};

export const createModifierGroupSvc = (
  tx: Tx,
  staff: StaffContext,
  newId: AppDeps["newId"],
  body: CreateModifierGroupBody,
): Effect.Effect<ModifierGroup, WriteError> => {
  const choices = body.choices.map((choice) => ({ id: newId<"ModifierChoice">(), skuId: choice.skuId }));
  const group = { ...body, id: newId<"ModifierGroup">(), choices };
  return writeQuery(() => insertModifierGroup(tx, staff.tenantId, group)).pipe(Effect.as(group));
};

export const getModifierGroupSvc = (
  tx: Tx,
  staff: StaffContext,
  groupId: string,
): Effect.Effect<ModifierGroup, DbError | NotFound> =>
  Effect.gen(function* () {
    const group = yield* dbQuery(() => findModifierGroup(tx, staff.tenantId, groupId));
    return group ?? (yield* new NotFound());
  });

export const listModifierGroupsSvc = (tx: Tx, staff: StaffContext): Effect.Effect<ModifierGroup[], DbError> =>
  dbQuery(() => listModifierGroups(tx, staff.tenantId));

export const offerModifierGroupSvc = (
  tx: Tx,
  staff: StaffContext,
  offer: ProductModifierGroup,
): Effect.Effect<ProductModifierGroup, WriteError> =>
  writeQuery(() => offerModifierGroup(tx, staff.tenantId, offer)).pipe(Effect.as(offer));

export const createSkuSvc = (
  tx: Tx,
  staff: StaffContext,
  newId: AppDeps["newId"],
  sku: CreateSkuBody & { productId: string },
): Effect.Effect<Sku, WriteError> => {
  const created = { id: newId<"Sku">(), ...sku, archived: false };
  return writeQuery(() => insertSku(tx, staff.tenantId, created)).pipe(Effect.as(created));
};

// -----
// A SKU that can be sold needs a standard price with no customer group or
// channel on today's business date (ADR 0009). An open-price SKU takes the price
// typed at the sale, and an archived SKU or product is not sold.
// -----
export const listProductsSvc = (
  tx: Tx,
  staff: StaffContext,
  now: AppDeps["now"],
  query: ProductQuery,
): Effect.Effect<ProductListItem[], DbError | NotFound> =>
  Effect.gen(function* () {
    const filter = { ...query, archived: query.archived === "true" };
    const products = yield* dbQuery(() => listProducts(tx, staff.tenantId, filter));
    const { data, date } = yield* priceDataNow(tx, staff, now);
    return products.map((product) => ({
      ...product,
      skus: product.skus.map((sku) => ({
        ...sku,
        noStandardPrice:
          !product.archived &&
          !sku.archived &&
          !sku.openPrice &&
          catchAllStandardPrice(parseId<"Sku">(sku.id), date, data) === null,
      })),
    }));
  });

export const listCategoriesSvc = (tx: Tx, staff: StaffContext): Effect.Effect<Category[], DbError> =>
  dbQuery(() => listCategories(tx, staff.tenantId));

export const listTaxClassesSvc = (tx: Tx, staff: StaffContext): Effect.Effect<TaxClass[], DbError> =>
  dbQuery(() => listTaxClasses(tx, staff.tenantId));

export const updateProductSvc = (
  tx: Tx,
  staff: StaffContext,
  productId: string,
  changes: UpdateProductBody,
): Effect.Effect<Product, WriteError> =>
  Effect.gen(function* () {
    const found = yield* writeQuery(() => updateProduct(tx, staff.tenantId, productId, changes));
    if (!found) return yield* new NotFound();
    return yield* getProductSvc(tx, staff, productId);
  });

export const updateSkuSvc = (
  tx: Tx,
  staff: StaffContext,
  skuId: string,
  changes: UpdateSkuBody,
): Effect.Effect<Sku, WriteError> =>
  Effect.gen(function* () {
    const sku = yield* writeQuery(() => updateSku(tx, staff.tenantId, skuId, changes));
    return sku ?? (yield* new NotFound());
  });

export const getProductSvc = (
  tx: Tx,
  staff: StaffContext,
  productId: string,
): Effect.Effect<Product, DbError | NotFound> =>
  Effect.gen(function* () {
    const product = yield* dbQuery(() => findProduct(tx, staff.tenantId, productId));
    return product ?? (yield* new NotFound());
  });
