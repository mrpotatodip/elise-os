import { parseBusinessDate, parseInstant, parseLocalTime, parseTimeZone } from "@repo/core";
import { resolveBundle, resolvePrice } from "@repo/pos";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type { Id } from "@repo/core";
import type { Sale } from "@repo/pos";

import type { Tx } from "../database.ts";
import { addPriceRow, loadPriceData } from "../price-data.ts";
import { posModifierGroups, posPriceLists, posSettings, posSkus } from "../schema/index.ts";
import { withTenant } from "../with-tenant.ts";
import { idFor, seedTenant, type SeededTenant } from "./seed.ts";
import { openTestDb, type TestDb } from "./test-db.ts";

let test: TestDb;
let club: SeededTenant;
let other: SeededTenant;

const clock = { timezone: parseTimeZone("Asia/Manila"), dayCutoff: parseLocalTime(240) };

const asClub = <Result>(run: (tx: Tx) => Promise<Result>) =>
  withTenant(test.db, { tenantId: club.tenantId, storeIds: null, staffId: null, terminalId: null }, run);

const saleOf = (skuId: Id<"Sku">, utc: string): Sale => ({
  skuId,
  storeId: club.storeId,
  clock,
  at: parseInstant(Date.parse(utc)),
  customerGroupId: null,
  channelId: null,
});

const postgresError = (run: Promise<unknown>) =>
  run.then(
    () => "no error",
    (error: Error) => (error.cause instanceof Error ? error.cause.message : error.message),
  );

const versionOf = (tx: Tx) =>
  tx
    .select({ version: posSettings.priceDataVersion })
    .from(posSettings)
    .then(([row]) => row?.version);

beforeAll(async () => {
  test = await openTestDb();
  club = await seedTenant(test, 1);
  other = await seedTenant(test, 2);
  await test.asApp();
});

afterAll(async () => {
  await test.close();
});

describe("loadPriceData", () => {
  it.each([
    { when: "on a Wednesday", utc: "2027-01-06T02:00:00Z", price: 300000 },
    { when: "on a Saturday", utc: "2027-01-09T02:00:00Z", price: 350000 },
    { when: "on the store's holiday, a Thursday", utc: "2027-04-01T02:00:00Z", price: 350000 },
  ])("prices the 18-hole green fee $when from the stored lists", async ({ utc, price }) => {
    const data = await asClub((tx) => loadPriceData(tx, club.tenantId, club.storeId));
    expect(resolvePrice(saleOf(club.greenFee18, utc), data)).toMatchObject({ unitPrice: price, standardPrice: 300000 });
  });

  it("expands the stored 27-hole bundle into its components in order", async () => {
    const data = await asClub((tx) => loadPriceData(tx, club.tenantId, club.storeId));
    const result = resolveBundle(saleOf(club.round27, "2027-01-06T02:00:00Z"), data);
    expect("refused" in result ? result : result.lines.map((line) => [line.skuId, line.amount])).toEqual([
      [club.greenFee18, 262500],
      [club.greenFee9, 157500],
    ]);
  });
});

describe("addPriceRow", () => {
  const newRow = (serial: number, overrides: Partial<Parameters<typeof addPriceRow>[2]> = {}) => ({
    id: idFor<"PriceRow">(1, serial),
    priceListId: club.weekendListId,
    skuId: club.greenFee9,
    price: 200000,
    effectiveFrom: parseBusinessDate("2027-01-01"),
    customerGroupId: null,
    channelId: null,
    ...overrides,
  });

  it("adds a row and bumps the price data version once", async () => {
    const [before, added, after] = await asClub(async (tx) => [
      await versionOf(tx),
      await addPriceRow(tx, club.tenantId, newRow(500)),
      await versionOf(tx),
    ]);
    expect(added).toMatchObject({ added: { id: idFor(1, 500), price: 200000 } });
    expect(Number(after) - Number(before)).toBe(1);
  });

  it("refuses a channel row that ties with a member row", async () => {
    const result = await asClub(async (tx) => {
      await addPriceRow(tx, club.tenantId, newRow(501, { skuId: club.round27, customerGroupId: club.memberGroupId }));
      return addPriceRow(tx, club.tenantId, newRow(502, { skuId: club.round27, channelId: club.channelId }));
    });
    expect(result).toEqual({ refused: "tie", tiesWith: idFor(1, 501) });
  });

  it("refuses a price list of another tenant", async () => {
    const result = await asClub((tx) =>
      addPriceRow(tx, club.tenantId, newRow(503, { priceListId: other.weekendListId })),
    );
    expect(result).toEqual({ refused: "unknown_price_list" });
  });
});

describe("rules the database keeps", () => {
  it("refuses a change to a SKU code", async () => {
    const changed = asClub((tx) => tx.update(posSkus).set({ code: "GF-18B" }).where(eq(posSkus.id, club.greenFee18)));
    expect(await postgresError(changed)).toBe("A SKU code never changes");
  });

  it("refuses a required modifier group with no minimum pick", async () => {
    const added = asClub((tx) =>
      tx
        .insert(posModifierGroups)
        .values({ tenantId: club.tenantId, id: idFor(1, 599), name: "Size", required: true, minPicks: 0, maxPicks: 1 }),
    );
    expect(await postgresError(added)).toMatch(/pos_modifier_groups_required/u);
  });

  it("refuses to turn the standard list into an ordinary one", async () => {
    const changed = asClub((tx) =>
      tx.update(posPriceLists).set({ standard: false, priority: 5 }).where(eq(posPriceLists.id, club.standardListId)),
    );
    expect(await postgresError(changed)).toBe("A price list never becomes or stops being the standard list");
  });

  it("refuses a second standard list", async () => {
    const added = asClub((tx) =>
      tx.insert(posPriceLists).values({
        tenantId: club.tenantId,
        id: idFor(1, 600),
        name: "Second standard",
        standard: true,
        priority: 0,
        days: ["mon", "tue", "wed", "thu", "fri", "sat", "sun", "holiday"],
      }),
    );
    expect(await postgresError(added)).toMatch(/pos_price_lists_one_standard/u);
  });

  it("refuses a price list that names another tenant's store", async () => {
    const added = asClub((tx) =>
      tx.insert(posPriceLists).values({
        tenantId: club.tenantId,
        id: idFor(1, 601),
        name: "Elsewhere",
        priority: 3,
        days: ["mon"],
        storeIds: [other.storeId],
      }),
    );
    expect(await postgresError(added)).toBe("A price list names only stores of its tenant");
  });
});
