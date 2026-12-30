import { parseId } from "@repo/core";
import { findBundlesBrokenBy, rowsInForce, standardListOf } from "@repo/pos";

import type { BusinessDate, Id } from "@repo/core";
import type { ImportRow } from "@repo/contracts";
import type { insertSku, loadImportCatalogue } from "@repo/db";
import type { PriceData, PriceRow } from "@repo/pos";

import type { AppDeps } from "#/lib/app-deps";

import { readCatalogueRow, type CatalogueColumn } from "./catalogue-row";
import type { ImportLine } from "./import-table";

type Catalogue = Awaited<ReturnType<typeof loadImportCatalogue>>;
type Sku = Catalogue["skus"][number];
type Fields = ReturnType<typeof readCatalogueRow>["fields"];
type Name = { readonly category: string; readonly product: string };

export type Prices = { readonly data: PriceData; readonly today: BusinessDate; readonly from: BusinessDate };

type PlannedRow = {
  readonly line: number;
  readonly key: string;
  readonly problems: string[];
  readonly notes: string[];
  created: boolean;
  changed: boolean;
  price?: PriceRow;
};

const nameKey = ({ category, product }: Name) => JSON.stringify([category, product]);

const changesTo = (sku: Sku, fields: Fields, taxClassId: string | undefined) =>
  Object.fromEntries(
    Object.entries({ ...fields, taxClassId }).filter(
      // SAFETY: every key of the row's fields is a column of a SKU.
      ([field, value]) => value !== undefined && value !== sku[field as keyof Sku],
    ),
  );

// -----
// Reads the whole file against the catalogue and says what each row would do,
// writing nothing. A refused row adds nothing to what is to be written.
// Rows of known codes are read first, so that a new SKU joins a product under
// the name the file gives it.
// -----
export function planCatalogue(
  lines: readonly ImportLine<CatalogueColumn>[],
  catalogue: Catalogue,
  prices: Prices,
  newId: AppDeps["newId"],
) {
  const categoryIds = new Map(catalogue.categories.map((category) => [category.name, category.id]));
  const categoryNames = new Map(catalogue.categories.map((category) => [category.id, category.name]));
  const taxClassIds = new Map(catalogue.taxClasses.map((taxClass) => [taxClass.key, taxClass.id]));
  const skus = new Map(catalogue.skus.map((sku) => [sku.code, sku]));
  const barcodes = new Map(
    catalogue.skus.filter((sku) => !sku.archived && sku.barcode !== null).map((sku) => [sku.barcode, sku.code]),
  );
  const codes = new Set<string>();
  const standard = standardListOf(prices.data).id;

  const categories: { id: Id<"Category">; name: string }[] = [];
  const newProducts = new Map<string, { id: string; categoryId: string; name: string }>();
  const productChanges = new Map<string, { name: Name; changes: { name?: string; categoryId?: string } }>();
  const newSkus: Parameters<typeof insertSku>[2][] = [];
  const skuChanges: { id: string; changes: ReturnType<typeof changesTo> }[] = [];

  const categoryId = (name: string, row: PlannedRow) => {
    const found = categoryIds.get(name);
    if (found !== undefined) return found;
    const id = newId<"Category">();
    categories.push({ id, name });
    categoryIds.set(name, id);
    row.notes.push(`New category ${name}`);
    return id;
  };

  function priceRow(skuId: string, price: number): PriceRow {
    return {
      id: newId<"PriceRow">(),
      priceListId: standard,
      skuId: parseId<"Sku">(skuId),
      price,
      effectiveFrom: prices.from,
      customerGroupId: null,
      channelId: null,
    };
  }

  const planPrice = (skuId: string, price: number, row: PlannedRow) => {
    const inForce = rowsInForce(standard, parseId<"Sku">(skuId), prices.from, prices.data.rows).find(
      (existing) => existing.customerGroupId === null && existing.channelId === null,
    );
    if (inForce?.price === price) return;
    if (inForce?.effectiveFrom === prices.from) {
      row.problems.push("This SKU already has a price from that date");
      return;
    }
    row.price = priceRow(skuId, price);
    row.changed = true;
    row.notes.push("New price");
  };

  const read = lines.map((line) => {
    const values = readCatalogueRow(line);
    const row: PlannedRow = {
      line: line.line,
      key: values.code,
      problems: values.problems,
      notes: [],
      created: false,
      changed: false,
    };
    const sku = skus.get(values.code);
    if (values.code !== "" && codes.has(values.code)) row.problems.push("The file has this SKU code twice");
    codes.add(values.code);
    const taxClassId = taxClassIds.get(values.taxClassKey);
    if (values.taxClassKey !== "" && taxClassId === undefined) {
      row.problems.push(`No tax class has the key ${values.taxClassKey}`);
    } else if (values.taxClassKey === "" && sku === undefined) {
      row.problems.push("A new SKU needs a tax class");
    }
    const { barcode } = values.fields;
    if (barcode !== undefined && sku?.archived !== true) {
      const holder = barcodes.get(barcode);
      if (holder !== undefined && holder !== values.code) row.problems.push("Another active SKU has this barcode");
      else barcodes.set(barcode, values.code);
    }
    return { values, row, sku, taxClassId };
  });

  for (const { values, row, sku, taxClassId } of read) {
    if (sku === undefined || row.problems.length > 0) continue;
    const name = { category: values.category, product: values.product };
    const earlier = productChanges.get(sku.productId);
    if (earlier !== undefined && nameKey(earlier.name) !== nameKey(name)) {
      row.problems.push("Another row of this file names this product differently");
      continue;
    }
    if (values.price !== undefined) planPrice(sku.id, values.price, row);
    if (row.problems.length > 0) continue;
    const product = catalogue.products.find((found) => found.id === sku.productId);
    const changes = {
      ...(product?.name !== name.product && { name: name.product }),
      ...(categoryNames.get(product?.categoryId ?? "") !== name.category && {
        categoryId: categoryId(name.category, row),
      }),
    };
    productChanges.set(sku.productId, { name, changes });
    const changed = changesTo(sku, values.fields, taxClassId);
    if (Object.keys(changed).length > 0) skuChanges.push({ id: sku.id, changes: changed });
    row.changed ||= Object.keys(changed).length > 0 || Object.keys(changes).length > 0;
  }

  const byName = new Map<string, string[]>();
  for (const product of catalogue.products.filter((found) => !found.archived)) {
    const name = productChanges.get(product.id)?.name ?? {
      category: categoryNames.get(product.categoryId) ?? "",
      product: product.name,
    };
    byName.set(nameKey(name), [...(byName.get(nameKey(name)) ?? []), product.id]);
  }

  for (const { values, row, sku, taxClassId } of read) {
    if (sku !== undefined || taxClassId === undefined || row.problems.length > 0) continue;
    const key = nameKey(values);
    const [found, another] = byName.get(key) ?? [];
    if (another !== undefined) {
      row.problems.push("Two products in this category have this name");
      continue;
    }
    let productId = found ?? newProducts.get(key)?.id;
    if (productId === undefined) {
      productId = newId<"Product">();
      const product = { id: productId, categoryId: categoryId(values.category, row), name: values.product };
      newProducts.set(key, product);
      row.notes.push(`New product ${values.product}`);
    }
    const { variant, barcode, ...flags } = values.fields;
    const id = newId<"Sku">();
    newSkus.push({
      id,
      productId,
      code: values.code,
      taxClassId,
      variant: variant ?? "",
      barcode: barcode ?? null,
      customerRule: flags.customerRule ?? "none",
      discountable: flags.discountable ?? true,
      soldAlone: flags.soldAlone ?? true,
      openPrice: flags.openPrice ?? false,
    });
    row.created = true;
    if (values.price !== undefined) row.price = priceRow(id, values.price);
  }

  const priceRows = read.flatMap(({ row }) => (row.price === undefined ? [] : [row.price]));
  const data = { ...prices.data, rows: [...prices.data.rows, ...priceRows] };
  const broken = findBundlesBrokenBy(priceRows, data, prices.today);
  for (const { row } of read) {
    const skuId = row.price?.skuId;
    const breaks = broken.some(
      (bundle) =>
        bundle.skuId === skuId || bundle.components.some((part) => part.pricing === "fixed" && part.skuId === skuId),
    );
    if (breaks) row.problems.push("This price would put a bundle below the sum of its fixed parts");
  }

  const rows: ImportRow[] = read.map(({ row }) => {
    const { line, key } = row;
    if (row.problems.length > 0) return { line, key, outcome: "refused", notes: row.problems };
    const outcome = row.created ? "created" : row.changed ? "changed" : "unchanged";
    return { line, key, outcome, notes: row.notes };
  });

  return {
    rows,
    categories,
    products: [...newProducts.values()],
    productChanges: [...productChanges].filter(([, change]) => Object.keys(change.changes).length > 0),
    skus: newSkus,
    skuChanges,
    priceRows,
  };
}
