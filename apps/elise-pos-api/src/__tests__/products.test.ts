import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { z } from "zod";

import { openTestApp, type TestApp } from "./harness.ts";

type Session = Awaited<ReturnType<TestApp["signIn"]>>;
type Body = Parameters<Session["call"]>[2];
type Ids = { productId: string; skuId: string };

let test: TestApp;
let session: Session;

const Created = z.object({ data: z.object({ id: z.uuid() }) });

const signedIn = async (tenantId: string, email: string) => {
  const signed = await test.signIn(email);
  await signed.call("PUT", "/me/tenant", { tenantId });
  return signed;
};

const create = async (path: string, body: Body) => {
  const answer = await session.call("POST", path, body);
  expect(answer).toMatchObject({ status: 201 });
  return Created.parse(answer.body).data.id;
};

const addProduct = async (name: string, categoryId: string, taxClassId: string, code: string) => {
  const productId = await create("/pos/products", { categoryId, name });
  const skuId = await create(`/pos/products/${productId}/skus`, { code, taxClassId });
  return { productId, skuId };
};

beforeAll(async () => {
  test = await openTestApp();
  const acme = await test.addTenant("Acme", "acme@example.com");
  session = await signedIn(acme.tenantId, "acme@example.com");
});

afterAll(async () => {
  await test.close();
});

describe("the product list", () => {
  let drinks: string;
  let shop: string;
  let tax: string;

  const names = async (query: string) => {
    const answer = await session.call("GET", `/pos/products${query}`);
    const rows = z.object({ data: z.array(z.object({ name: z.string() })) }).parse(answer.body);
    return rows.data.map((row) => row.name);
  };

  beforeAll(async () => {
    drinks = await create("/pos/categories", { name: "Drinks" });
    shop = await create("/pos/categories", { name: "Shop" });
    tax = await create("/pos/tax-classes", { key: "vat", name: "VAT" });
    await addProduct("Iced tea", drinks, tax, "TEA-1");
    await addProduct("Cap", shop, tax, "HEAD-1");
    await addProduct("Towel 100%", shop, tax, "TOW-1");
  });

  it("answers each product by name with its category and SKUs", async () => {
    const answer = await session.call("GET", "/pos/products");
    expect(answer).toMatchObject({
      status: 200,
      body: {
        data: [
          { name: "Cap", categoryId: shop, archived: false, skus: [{ code: "HEAD-1", archived: false }] },
          { name: "Iced tea", categoryId: drinks, skus: [{ code: "TEA-1" }] },
          { name: "Towel 100%", categoryId: shop, skus: [{ code: "TOW-1" }] },
        ],
      },
    });
  });

  it.each([
    { query: "?q=iced", found: ["Iced tea"] },
    { query: "?q=head-", found: ["Cap"] },
    { query: "?q=%25", found: ["Towel 100%"] },
    { query: "?q=nothing", found: [] },
  ])("searches names and SKU codes with $query", async ({ query, found }) => {
    expect(await names(query)).toEqual(found);
  });

  it("keeps one category", async () => {
    expect(await names(`?categoryId=${shop}`)).toEqual(["Cap", "Towel 100%"]);
  });

  it("shows archived products only when asked", async () => {
    const gone = await addProduct("Visor", shop, tax, "VIS-1");
    await session.call("PATCH", `/pos/products/${gone.productId}`, { archived: true });
    expect(await names("")).not.toContain("Visor");
    expect(await names("?archived=true")).toEqual(["Visor"]);
  });
});

const refused = (status: number, code: string) => ({ status, body: { data: null, error: { code } } });

describe("a SKU with no standard price", () => {
  const flagOf = async (code: string) => {
    const answer = await session.call("GET", `/pos/products?q=${code}`);
    const Listed = z.object({
      data: z.array(z.object({ skus: z.array(z.object({ code: z.string(), noStandardPrice: z.boolean() })) })),
    });
    return Listed.parse(answer.body).data.flatMap((product) => product.skus)[0]?.noStandardPrice;
  };

  const sku = async (code: string) => {
    const categoryId = await create("/pos/categories", { name: `${code} category` });
    const taxClassId = await create("/pos/tax-classes", { key: code, name: `${code} tax` });
    return addProduct(code, categoryId, taxClassId, code);
  };

  const price = async (skuId: string, effectiveFrom: string, extra: Body = {}) => {
    const answer = await session.call("GET", "/pos/price-lists");
    const lists = z.object({ data: z.array(z.object({ id: z.uuid(), standard: z.boolean() })) }).parse(answer.body);
    const listId = lists.data.find((list) => list.standard)?.id ?? "";
    await create(`/pos/price-lists/${listId}/price-rows`, { skuId, price: 100, effectiveFrom, ...extra });
  };

  it("is flagged until a standard price is in force for every sale", async () => {
    const { skuId } = await sku("FLAG-1");
    expect(await flagOf("FLAG-1")).toBe(true);
    await price(skuId, "2027-02-01");
    const channel = await create("/pos/channels", { key: "flag", name: "Flag" });
    await price(skuId, "2027-01-01", { channelId: channel });
    expect(await flagOf("FLAG-1")).toBe(true);
    await price(skuId, "2027-01-15");
    expect(await flagOf("FLAG-1")).toBe(false);
  });

  it.each([
    { kind: "an archived SKU", change: { archived: true }, path: "skus" },
    { kind: "an open-price SKU", change: { openPrice: true }, path: "skus" },
  ])("is not flagged for $kind", async ({ change }) => {
    const code = `FLAG-${Object.keys(change).join("")}`;
    const { skuId } = await sku(code);
    await session.call("PATCH", `/pos/skus/${skuId}`, change);
    expect(await flagOf(code)).toBe(false);
  });
});

const addOne = async (label: string) => {
  const categoryId = await create("/pos/categories", { name: `${label} category` });
  const taxClassId = await create("/pos/tax-classes", { key: label, name: `${label} tax` });
  const item = await addProduct(`${label} product`, categoryId, taxClassId, `${label}-1`);
  return { ...item, categoryId, taxClassId };
};

describe("categories and tax classes", () => {
  it.each([
    { path: "/pos/categories", body: { name: "Listed" }, row: { name: "Listed" } },
    { path: "/pos/tax-classes", body: { key: "listed", name: "Listed" }, row: { key: "listed", name: "Listed" } },
  ])("are listed at $path", async ({ path, body, row }) => {
    const id = await create(path, body);
    expect(await session.call("GET", path)).toMatchObject({
      status: 200,
      body: { data: expect.arrayContaining([{ id, ...row }]) },
    });
  });
});

describe("editing a product", () => {
  it("changes its name and category", async () => {
    const item = await addOne("Rename");
    const categoryId = await create("/pos/categories", { name: "Moved to" });
    const changes = { name: "New name", categoryId };
    expect(await session.call("PATCH", `/pos/products/${item.productId}`, changes)).toMatchObject({
      status: 200,
      body: { data: { ...changes, archived: false } },
    });
    expect((await session.call("GET", `/pos/products/${item.productId}`)).body).toMatchObject({ data: changes });
  });

  it("archives it and brings it back", async () => {
    const item = await addOne("Shelve");
    const path = `/pos/products/${item.productId}`;
    await session.call("PATCH", path, { archived: true });
    expect((await session.call("GET", path)).body).toMatchObject({ data: { archived: true } });
    await session.call("PATCH", path, { archived: false });
    expect((await session.call("GET", path)).body).toMatchObject({ data: { archived: false } });
  });

  it.each([{}, { name: "  " }])("is refused with %o", async (body) => {
    const item = await addOne(`Blank ${Object.keys(body).length}`);
    expect(await session.call("PATCH", `/pos/products/${item.productId}`, body)).toMatchObject(
      refused(400, "VALIDATION_ERROR"),
    );
  });
});

describe("editing a SKU", () => {
  it("changes its variant, barcode, tax class and flags", async () => {
    const item = await addOne("Edit");
    const taxClassId = await create("/pos/tax-classes", { key: "exempt", name: "Exempt" });
    const changes = {
      variant: "Large",
      barcode: "999",
      taxClassId,
      discountable: false,
      soldAlone: false,
      openPrice: true,
    };
    expect(await session.call("PATCH", `/pos/skus/${item.skuId}`, changes)).toMatchObject({
      status: 200,
      body: { data: { code: "Edit-1", ...changes } },
    });
    expect((await session.call("GET", `/pos/products/${item.productId}`)).body).toMatchObject({
      data: { skus: [{ code: "Edit-1", ...changes }] },
    });
  });

  it("never changes its code", async () => {
    const item = await addOne("Keep");
    expect(await session.call("PATCH", `/pos/skus/${item.skuId}`, { code: "OTHER" })).toMatchObject(
      refused(400, "VALIDATION_ERROR"),
    );
    expect((await session.call("GET", `/pos/products/${item.productId}`)).body).toMatchObject({
      data: { skus: [{ code: "Keep-1" }] },
    });
  });

  it("frees its barcode while archived, and cannot come back onto a taken one", async () => {
    const first = await addOne("First");
    const second = await addOne("Second");
    await session.call("PATCH", `/pos/skus/${first.skuId}`, { barcode: "555" });
    await session.call("PATCH", `/pos/skus/${first.skuId}`, { archived: true });
    expect(await session.call("PATCH", `/pos/skus/${second.skuId}`, { barcode: "555" })).toMatchObject({ status: 200 });
    expect(await session.call("PATCH", `/pos/skus/${first.skuId}`, { archived: false })).toMatchObject(
      refused(409, "BARCODE_TAKEN"),
    );
  });
});

describe("a catalogue edit", () => {
  const version = async () => {
    const rows = await test.query(sql`select sum(price_data_version)::int as version from pos_settings`);
    return z.object({ version: z.number() }).parse(rows[0]).version;
  };

  it.each([
    { table: "pos_products", path: (item: { productId: string }) => `/pos/products/${item.productId}` },
    { table: "pos_skus", path: (item: { skuId: string }) => `/pos/skus/${item.skuId}` },
  ])("of $table bumps the price data version and writes the audit log", async ({ table, path }) => {
    const item = await addOne(`Trail ${table}`);
    const before = await version();
    expect(await session.call("PATCH", path(item), { archived: true })).toMatchObject({ status: 200 });
    expect(await version()).toBe(before + 1);
    const rows = await test.query(sql`
      select action, after ->> 'archived' as archived from audit_log
      where table_name = ${table} and action = 'update' and staff_id is not null order by id desc limit 1`);
    expect(rows).toEqual([{ action: "update", archived: "true" }]);
  });
});

describe("another tenant's product and SKU", () => {
  it.each([
    { route: "PATCH their product", url: (theirs: Ids) => `/pos/products/${theirs.productId}`, field: "name" },
    { route: "PATCH their SKU", url: (theirs: Ids) => `/pos/skus/${theirs.skuId}`, field: "variant" },
  ])("answers not found on $route and stays out of my list", async ({ route, url, field }) => {
    const theirs = await addOne(`Theirs ${route}`);
    const other = await test.addTenant(route, `${route.length}@example.com`);
    const stranger = await signedIn(other.tenantId, `${route.length}@example.com`);
    expect(await stranger.call("PATCH", url(theirs), { [field]: "Mine" })).toMatchObject(refused(404, "NOT_FOUND"));
    expect((await stranger.call("GET", "/pos/products")).body).toMatchObject({ data: [] });
  });
});
