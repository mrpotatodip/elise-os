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
} from "@repo/db";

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
} from "@repo/contracts";
import type { StaffContext, Tx } from "@repo/db";

import type { AppDeps } from "#/lib/app-deps";
import { type DbError, dbQuery, NotFound } from "#/lib/effect-runner";
import { type WriteError, writeQuery } from "#/modules/catalogue/handlers/write-query";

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
  const created = { ...product, skus: [], modifierGroupIds: [] };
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

export const getProductSvc = (
  tx: Tx,
  staff: StaffContext,
  productId: string,
): Effect.Effect<Product, DbError | NotFound> =>
  Effect.gen(function* () {
    const product = yield* dbQuery(() => findProduct(tx, staff.tenantId, productId));
    return product ?? (yield* new NotFound());
  });
