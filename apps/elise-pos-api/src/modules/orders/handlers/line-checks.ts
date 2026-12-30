import { Effect } from "effect";
import { parseId } from "@repo/core";
import { listModifierChoices, listOfferedGroups } from "@repo/db";
import { checkPicks, meetsCustomerRule, resolvePrice, type PriceData, type Sale, type Sku } from "@repo/pos";

import type { AddOrderLineBody } from "@repo/contracts";
import type { StaffContext, Tx } from "@repo/db";

import { type DbError, dbQuery, NotFound, Refused } from "#/lib/effect-runner";
import { priceRefused } from "#/lib/price-refusals";

const refuse = (status: 403 | 409 | 422, code: string, message: string) => new Refused({ status, code, message });

// -----
// A rule of the catalogue or of a permission role. Online it refuses the sale.
// A queued line's sale is already made (ADR 0019), so `flags` takes its code.
// -----
export const rule = (refusal: Refused | NotFound | null, flags?: string[]): Effect.Effect<void, NotFound | Refused> => {
  if (refusal === null) return Effect.void;
  if (flags === undefined || refusal._tag === "NotFound") return Effect.fail(refusal);
  return Effect.sync(() => {
    flags.push(refusal.code);
  });
};

export const soldSku = (data: PriceData, sale: Sale, flags?: string[]): Effect.Effect<Sku, NotFound | Refused> =>
  Effect.gen(function* () {
    const sku = data.skus.get(sale.skuId);
    if (sku === undefined) return yield* new NotFound();
    if (sku.archived) yield* rule(priceRefused("sku_archived"), flags);
    if (!sku.soldAlone) {
      const message = "This add-on is sold only as a choice on another line";
      yield* rule(refuse(409, "SKU_NOT_SOLD_ALONE", message), flags);
    }
    return sku;
  });

export const sellableSku = (data: PriceData, sale: Sale, flags?: string[]): Effect.Effect<Sku, NotFound | Refused> =>
  Effect.gen(function* () {
    const sku = yield* soldSku(data, sale, flags);
    if (data.bundles.has(sku.id)) {
      yield* rule(refuse(409, "SKU_IS_BUNDLE", "A bundle is sold with its component lines"), flags);
    }
    return sku;
  });

export const pickedSkus = (
  tx: Tx,
  staff: StaffContext,
  data: PriceData,
  sku: Sku,
  body: AddOrderLineBody,
  flags?: string[],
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
      if (choiceSku.archived) yield* rule(priceRefused("sku_archived"), flags);
      skus.push({ choiceId, sku: choiceSku });
    }
    const wrong = checkPicks(offered, picked);
    if (wrong === "not_offered") {
      yield* rule(refuse(422, "MODIFIER_NOT_OFFERED", "This product does not offer that choice"), flags);
    }
    if (wrong === "wrong_count") {
      yield* rule(refuse(422, "MODIFIER_PICKS", "The choices are outside a group's minimum and maximum"), flags);
    }
    return skus;
  });

export const checkCustomer = (
  skus: readonly Sku[],
  customerKind: "person" | "organisation" | null,
  flags?: string[],
): Effect.Effect<void, NotFound | Refused> =>
  rule(
    skus.every((sku) => meetsCustomerRule(sku.customerRule, customerKind))
      ? null
      : refuse(422, "CUSTOMER_REQUIRED", "This item needs a customer on the order"),
    flags,
  );

type LinePrice = {
  readonly unitPrice: number;
  readonly standardPrice: number;
  readonly priceRowId: string | null;
};

const typedRefusal = (staff: StaffContext, body: AddOrderLineBody): Refused | null => {
  if (!staff.permissions.includes("price.open")) {
    return refuse(403, "FORBIDDEN", "Your permission role does not allow this");
  }
  return body.note === undefined ? refuse(422, "OPEN_PRICE_NEEDS_NOTE", "An open price needs a note") : null;
};

// -----
// A queued line's price stands. A typed one (no price row) is flagged when the
// SKU or the role would no longer take it.
// -----
export const keptPrice = (
  staff: StaffContext,
  sku: Sku,
  body: AddOrderLineBody,
  price: LinePrice,
  flags: string[],
): Effect.Effect<LinePrice, NotFound | Refused> =>
  Effect.gen(function* () {
    if (price.priceRowId !== null) return price;
    if (!sku.openPrice) {
      yield* rule(refuse(422, "PRICE_NOT_OPEN", "A listed price is never changed at the sale"), flags);
    }
    yield* rule(typedRefusal(staff, body), flags);
    return price;
  });

const typedPrice = (staff: StaffContext, body: AddOrderLineBody): Effect.Effect<LinePrice, NotFound | Refused> => {
  const refusal = typedRefusal(staff, body);
  if (refusal !== null) return Effect.fail(refusal);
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
