import type { TerminalCopy } from "@repo/contracts";
import { describe, expect, it } from "vitest";

import { tillItems } from "../utils/terminal-catalogue.ts";
import { orderPrices } from "../utils/terminal-pricing.ts";
import type { TillOrder } from "../utils/terminal-view.ts";
import { fakeCopy, IDS, withPersonRule } from "./fake-copy.ts";

const AT = Date.parse("2026-12-30T01:00:00.000Z");
const order: TillOrder = {
  id: "01900000-0000-7000-8000-000000000020",
  number: "FD1-00001",
  customerId: null,
  channelId: null,
  version: 1,
  paid: 0,
  lines: [],
  externalId: null,
  passport: null,
  linkedOrderId: null,
  heldKey: null,
  closed: false,
  voided: false,
};

// -----
// The ball offers one choice, and the choice's SKU sits on another product.
// -----
const withChoice = () => withPersonRule(fakeCopy(), "choice");

const choiceSkus = (copy: TerminalCopy) =>
  tillItems(copy, order, AT).flatMap((item) => item.groups.flatMap((group) => group.choices));

const archiving = (copy: TerminalCopy, what: "sku" | "product"): TerminalCopy => {
  const { skus, products } = copy.catalogue;
  return {
    ...copy,
    catalogue: {
      ...copy.catalogue,
      skus: skus.map((sku) => (what === "sku" && sku.id !== IDS.ball ? { ...sku, archived: true } : sku)),
      products: products.map((product) =>
        what === "product" && product.id !== IDS.product ? { ...product, archived: true } : product,
      ),
    },
  };
};

describe("what the till offers", () => {
  it("offers a choice whose SKU is sold", () => {
    expect(choiceSkus(withChoice())).toHaveLength(1);
  });

  it.each(["sku", "product"] as const)("hides a choice whose %s is archived", (what) => {
    expect(choiceSkus(archiving(withChoice(), what))).toEqual([]);
  });

  it("does not price a bundle with a part of an archived product", () => {
    const copy = withPersonRule(fakeCopy(), "bundle part");
    const [product] = copy.catalogue.products;
    if (product === undefined) throw new Error("The fake copy has a product");
    const gone = { ...product, id: "01900000-0000-7000-8000-000000000035", archived: true };
    const skus = copy.catalogue.skus.map((sku) => (sku.id === IDS.ball ? sku : { ...sku, productId: gone.id }));
    const retired = { ...copy, catalogue: { ...copy.catalogue, skus, products: [product, gone] } };
    expect(orderPrices(copy, order, AT).bundle(IDS.ball)).not.toBeNull();
    expect(orderPrices(retired, order, AT).bundle(IDS.ball)).toBeNull();
  });
});
