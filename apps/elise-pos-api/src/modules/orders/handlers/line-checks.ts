import { Effect } from "effect";
import { parseId } from "@repo/core";
import { listModifierChoices, listOfferedGroups } from "@repo/db";
import { checkPicks, meetsCustomerRule, resolvePrice, type PriceData, type Sale, type Sku } from "@repo/pos";

import type { AddOrderLineBody } from "@repo/contracts";
import type { StaffContext, Tx } from "@repo/db";

import { type DbError, dbQuery, NotFound, Refused } from "#/lib/effect-runner";
import { priceRefused } from "#/lib/price-refusals";

const refuse = (status: 403 | 409 | 422, code: string, message: string) => new Refused({ status, code, message });

export const soldSku = (data: PriceData, sale: Sale): Effect.Effect<Sku, NotFound | Refused> => {
  const sku = data.skus.get(sale.skuId);
  if (sku === undefined) return Effect.fail(new NotFound());
  if (sku.archived) return Effect.fail(priceRefused("sku_archived"));
  if (!sku.soldAlone) {
    return Effect.fail(refuse(409, "SKU_NOT_SOLD_ALONE", "This add-on is sold only as a choice on another line"));
  }
  return Effect.succeed(sku);
};

export const sellableSku = (data: PriceData, sale: Sale): Effect.Effect<Sku, NotFound | Refused> =>
  soldSku(data, sale).pipe(
    Effect.filterOrFail(
      (sku) => !data.bundles.has(sku.id),
      () => refuse(409, "SKU_IS_BUNDLE", "A bundle is sold with its component lines"),
    ),
  );

export const pickedSkus = (
  tx: Tx,
  staff: StaffContext,
  data: PriceData,
  sku: Sku,
  body: AddOrderLineBody,
): Effect.Effect<{ readonly choiceId: string; readonly sku: Sku }[], DbError | NotFound | Refused> =>
  Effect.gen(function* () {
    const picked = body.modifiers.map((modifier) => modifier.choiceId);
    const choices = yield* dbQuery(() => listModifierChoices(tx, staff.tenantId, picked));
    const groups = yield* dbQuery(() => listOfferedGroups(tx, staff.tenantId, sku.productId));
    const offered = groups.map((group) => ({
      ...group,
      choiceIds: choices.filter((choice) => choice.groupId === group.id && !choice.archived).map((choice) => choice.id),
    }));
    const found = new Map(choices.map((choice) => [choice.id, choice.skuId]));
    const skus: { choiceId: string; sku: Sku }[] = [];
    for (const choiceId of picked) {
      const skuId = found.get(choiceId);
      const choiceSku = skuId === undefined ? undefined : data.skus.get(parseId<"Sku">(skuId));
      if (choiceSku === undefined) return yield* new NotFound();
      skus.push({ choiceId, sku: choiceSku });
    }
    const wrong = checkPicks(offered, picked);
    if (wrong === "not_offered") {
      return yield* refuse(422, "MODIFIER_NOT_OFFERED", "This product does not offer that choice");
    }
    if (wrong === "wrong_count") {
      return yield* refuse(422, "MODIFIER_PICKS", "The choices are outside a group's minimum and maximum");
    }
    return skus;
  });

export const checkCustomer = (
  skus: readonly Sku[],
  customerKind: "person" | "organisation" | null,
): Effect.Effect<void, Refused> =>
  skus.every((sku) => meetsCustomerRule(sku.customerRule, customerKind))
    ? Effect.void
    : Effect.fail(refuse(422, "CUSTOMER_REQUIRED", "This item needs a customer on the order"));

type LinePrice = {
  readonly unitPrice: number;
  readonly standardPrice: number;
  readonly priceRowId: string | null;
};

const typedPrice = (staff: StaffContext, body: AddOrderLineBody): Effect.Effect<LinePrice, NotFound | Refused> => {
  if (!staff.permissions.includes("price.open")) {
    return Effect.fail(refuse(403, "FORBIDDEN", "Your permission role does not allow this"));
  }
  if (body.note === undefined) {
    return Effect.fail(refuse(422, "OPEN_PRICE_NEEDS_NOTE", "An open price needs a note"));
  }
  const { price } = body;
  return price === undefined
    ? Effect.fail(priceRefused("open_price_needs_amount"))
    : Effect.succeed({ unitPrice: price, standardPrice: price, priceRowId: null });
};

export const linePrice = (
  staff: StaffContext,
  data: PriceData,
  sale: Sale,
  sku: Sku,
  body: AddOrderLineBody,
): Effect.Effect<LinePrice, NotFound | Refused> => {
  if (sku.openPrice) return typedPrice(staff, body);
  if (body.price !== undefined) {
    return Effect.fail(refuse(422, "PRICE_NOT_OPEN", "A listed price is never changed at the sale"));
  }
  const price = resolvePrice(sale, data);
  return "refused" in price ? Effect.fail(priceRefused(price.refused)) : Effect.succeed(price);
};

export const choicePrice = (data: PriceData, sale: Sale, sku: Sku) => {
  const price = resolvePrice({ ...sale, skuId: sku.id }, data);
  return "refused" in price ? Effect.fail(priceRefused(price.refused)) : Effect.succeed(price);
};
