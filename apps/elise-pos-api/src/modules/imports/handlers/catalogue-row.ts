import { parseAmount } from "@repo/core";

import type { ImportLine } from "./import-table";

export const CATALOGUE_COLUMNS = [
  "sku_code",
  "category",
  "product",
  "variant",
  "barcode",
  "tax_class",
  "customer_rule",
  "discountable",
  "sold_alone",
  "open_price",
  "price",
] as const;

export type CatalogueColumn = (typeof CATALOGUE_COLUMNS)[number];

const FLAGS: ReadonlyMap<string, boolean> = new Map([
  ["yes", true],
  ["true", true],
  ["no", false],
  ["false", false],
]);

const RULES = ["none", "any", "person"] as const;

// -----
// A blank cell is `undefined`: a known SKU keeps what it has, and a new one
// takes the default.
// -----
export function readCatalogueRow({ cell }: ImportLine<CatalogueColumn>) {
  const problems: string[] = [];
  const need = (column: CatalogueColumn, name: string) => {
    const text = cell(column);
    if (text === "") problems.push(`A row needs ${name}`);
    return text;
  };
  const flag = (column: CatalogueColumn) => {
    const text = cell(column).toLowerCase();
    if (text === "") return undefined;
    const value = FLAGS.get(text);
    if (value === undefined) problems.push(`Write ${column} as yes or no`);
    return value;
  };
  const code = need("sku_code", "a SKU code");
  const category = need("category", "a category");
  const product = need("product", "a product");
  const ruleText = cell("customer_rule").toLowerCase();
  const customerRule = RULES.find((rule) => rule === ruleText);
  if (ruleText !== "" && customerRule === undefined) problems.push("Customer rule is none, any or person");
  const priceText = cell("price");
  const price = priceText === "" ? undefined : parseAmount(priceText);
  if (price === null) problems.push("Write the price as an amount such as 150.00");
  return {
    problems,
    code,
    category,
    product,
    taxClassKey: cell("tax_class"),
    price: price ?? undefined,
    fields: {
      variant: cell("variant") || undefined,
      barcode: cell("barcode") || undefined,
      customerRule,
      discountable: flag("discountable"),
      soldAlone: flag("sold_alone"),
      openPrice: flag("open_price"),
    },
  };
}
