import { parseAmount, parseId } from "@repo/core";
import { findPriceRowTie, rowsInForce } from "@repo/pos";

import type { listChannels, listCustomerGroups, listPriceLists, loadImportCatalogue } from "@repo/db";
import type { PriceRow } from "@repo/pos";

import type { AppDeps } from "#/lib/app-deps";

import type { ImportLine } from "./import-table";
import { type PlannedRow, type Prices, refuseBrokenBundles, toImportRow } from "./planned-rows";

export const PRICE_COLUMNS = ["price_list", "sku_code", "price", "customer_group", "channel"] as const;

export type PriceColumn = (typeof PRICE_COLUMNS)[number];

type PriceSetup = {
  readonly lists: Awaited<ReturnType<typeof listPriceLists>>;
  readonly skus: Awaited<ReturnType<typeof loadImportCatalogue>>["skus"];
  readonly groups: Awaited<ReturnType<typeof listCustomerGroups>>;
  readonly channels: Awaited<ReturnType<typeof listChannels>>;
};

const sameSale = (left: PriceRow, right: PriceRow) =>
  left.priceListId === right.priceListId &&
  left.skuId === right.skuId &&
  left.customerGroupId === right.customerGroupId &&
  left.channelId === right.channelId;

const dimensionsOf = (row: PriceRow) => Number(row.customerGroupId !== null) + Number(row.channelId !== null);

// -----
// Reads one line against the setup. A price list is named by its name, which
// need not be unique; a blank group or channel is every group or channel.
// -----
const readPriceLine = ({ cell }: ImportLine<PriceColumn>, setup: PriceSetup) => {
  const problems: string[] = [];
  const need = (column: PriceColumn, name: string) => {
    const text = cell(column);
    if (text === "") problems.push(`A row needs ${name}`);
    return text;
  };
  const optional = <Found extends { id: string; key: string }>(
    column: PriceColumn,
    name: string,
    all: readonly Found[],
  ) => {
    const key = cell(column);
    const found = all.find((one) => one.key === key);
    if (key !== "" && found === undefined) problems.push(`No ${name} has the key ${key}`);
    return found?.id ?? null;
  };

  const listName = need("price_list", "a price list");
  const [list, another] = setup.lists.filter((one) => !one.archived && one.name === listName);
  if (listName !== "" && list === undefined) problems.push(`No price list is named ${listName}`);
  if (another !== undefined) problems.push(`Two price lists are named ${listName}`);
  const code = need("sku_code", "a SKU code");
  const sku = setup.skus.find((one) => one.code === code);
  if (code !== "" && sku === undefined) problems.push(`No SKU has the code ${code}`);
  const priceText = need("price", "a price");
  const price = parseAmount(priceText);
  if (priceText !== "" && price === null) problems.push("Write the price as an amount such as 150.00");
  const groupId = optional("customer_group", "customer group", setup.groups);
  const channelId = optional("channel", "channel", setup.channels);
  return { problems, code, listName, listId: list?.id, skuId: sku?.id, price, groupId, channelId };
};

// -----
// Says what each row of a price file would do, writing nothing. Rows are matched
// on list, SKU, customer group and channel.
// -----
export function planPrices(
  lines: readonly ImportLine<PriceColumn>[],
  setup: PriceSetup,
  prices: Prices,
  newId: AppDeps["newId"],
) {
  const candidates: PriceRow[] = [];
  const read: PlannedRow[] = lines.map((line) => {
    const values = readPriceLine(line, setup);
    const { problems, listId, skuId, price, groupId, channelId } = values;
    const row: PlannedRow = {
      line: line.line,
      key: values.code,
      problems,
      notes: [],
      created: false,
      changed: false,
    };
    if (problems.length > 0 || listId === undefined || skuId === undefined || price === null) return row;
    const candidate: PriceRow = {
      id: newId<"PriceRow">(),
      priceListId: listId,
      skuId: parseId<"Sku">(skuId),
      price,
      effectiveFrom: prices.from,
      customerGroupId: groupId === null ? null : parseId<"CustomerGroup">(groupId),
      channelId: channelId === null ? null : parseId<"Channel">(channelId),
    };
    if (candidates.some((other) => sameSale(other, candidate))) {
      problems.push("The file prices this sale twice");
      return row;
    }
    candidates.push(candidate);
    const inForce = rowsInForce(listId, candidate.skuId, prices.from, prices.data.rows).find((existing) =>
      sameSale(existing, candidate),
    );
    if (inForce?.price === price) return row;
    if (inForce?.effectiveFrom === prices.from) {
      problems.push("This SKU already has a price from that date");
      return row;
    }
    row.price = candidate;
    row.created = inForce === undefined;
    row.changed = inForce !== undefined;
    row.notes.push(`New price in ${values.listName}`);
    return row;
  });

  const all = [...prices.data.rows, ...candidates];
  for (const row of read) {
    if (row.price !== undefined && findPriceRowTie(row.price, all) !== null) {
      row.problems.push("A group price and a channel price could match one sale: price the two together too");
    }
  }
  refuseBrokenBundles(read, prices);

  return {
    rows: read.map(toImportRow),
    // -----
    // The row for a group and a channel together goes first: it is what lets the
    // two single rows be written without a tie.
    // -----
    priceRows: read
      .flatMap((row) => (row.price === undefined ? [] : [row.price]))
      .toSorted((left, right) => dimensionsOf(right) - dimensionsOf(left)),
  };
}
