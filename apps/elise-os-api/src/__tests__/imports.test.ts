import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { z } from "zod";

import { openTestApp, type TestApp } from "./harness.ts";

type Session = Awaited<ReturnType<TestApp["signIn"]>>;
type Body = Parameters<Session["call"]>[2];

let test: TestApp;
let session: Session;

const HEADER = "sku_code,category,product,variant,barcode,tax_class,customer_rule,price";
const DATE = "2027-02-01";

const Listed = z.object({
  data: z.array(
    z.object({
      name: z.string(),
      categoryId: z.uuid(),
      skus: z.array(z.looseObject({ id: z.uuid(), code: z.string() })),
    }),
  ),
});
const Named = z.object({ data: z.array(z.object({ id: z.uuid(), name: z.string() })) });
const Lists = z.object({ data: z.array(z.object({ id: z.uuid(), standard: z.boolean() })) });
const Rows = z.object({
  data: z.array(z.object({ skuCode: z.string(), price: z.number(), effectiveFrom: z.string() })),
});
const Created = z.object({ data: z.object({ id: z.uuid() }) });

const signedIn = async (name: string, email: string) => {
  const tenant = await test.addTenant(name, email);
  const signed = await test.signIn(email);
  await signed.call("PUT", "/me/tenant", { tenantId: tenant.tenantId });
  const answer = await signed.call("POST", "/pos/tax-classes", { key: "vat", name: "VAT" });
  expect(answer).toMatchObject({ status: 201 });
  return signed;
};

const send = (mode: "preview" | "apply", lines: string[], as = session, effectiveFrom = DATE) =>
  as.call("POST", "/pos/imports", { kind: "catalogue", mode, effectiveFrom, csv: [HEADER, ...lines].join("\n") });

const get = async (path: string, as = session) => (await as.call("GET", path)).body;
const productsOf = async (as = session) => Listed.parse(await get("/pos/products", as)).data;
const categoriesOf = async () => Named.parse(await get("/pos/categories")).data.map((category) => category.name);
const pricesOf = async (code: string) => {
  const standard = Lists.parse(await get("/pos/price-lists")).data.find((list) => list.standard);
  const rows = Rows.parse(await get(`/pos/price-lists/${standard?.id ?? ""}/price-rows`)).data;
  return rows.filter((row) => row.skuCode === code).map(({ price, effectiveFrom }) => ({ price, effectiveFrom }));
};

beforeAll(async () => {
  test = await openTestApp();
  session = await signedIn("Acme", "acme@example.com");
});

afterAll(async () => {
  await test.close();
});

describe("a catalogue file of new SKUs", () => {
  const file = [
    'TEA-S,Drinks,"Iced tea, house",Small,111,vat,,19.99',
    'TEA-L,Drinks,"Iced tea, house",Large,,vat,,150',
    "CAP-1,Shop,Cap,,,vat,person,0.1",
  ];

  it("is previewed row by row and writes nothing", async () => {
    expect(await send("preview", file)).toMatchObject({
      status: 200,
      body: {
        data: {
          applied: false,
          rows: [
            { line: 2, key: "TEA-S", outcome: "created" },
            { line: 3, key: "TEA-L", outcome: "created" },
            { line: 4, key: "CAP-1", outcome: "created" },
          ],
        },
      },
    });
    expect(await productsOf()).toEqual([]);
    expect(await categoriesOf()).toEqual([]);
  });

  it("is applied with its categories, products, SKUs and exact minor units", async () => {
    expect(await send("apply", file)).toMatchObject({ status: 200, body: { data: { applied: true } } });
    expect(await categoriesOf()).toEqual(["Drinks", "Shop"]);
    expect(await productsOf()).toMatchObject([
      { name: "Cap", skus: [{ code: "CAP-1", customerRule: "person", barcode: null }] },
      {
        name: "Iced tea, house",
        skus: [
          { code: "TEA-L", variant: "Large" },
          { code: "TEA-S", variant: "Small", barcode: "111" },
        ],
      },
    ]);
    expect(await pricesOf("TEA-S")).toEqual([{ price: 1999, effectiveFrom: DATE }]);
    expect(await pricesOf("TEA-L")).toEqual([{ price: 15_000, effectiveFrom: DATE }]);
    expect(await pricesOf("CAP-1")).toEqual([{ price: 10, effectiveFrom: DATE }]);
  });
});

describe("a file of SKUs already known by code", () => {
  beforeAll(async () => {
    await send("apply", ["MUG-1,Shop,Mug,White,,vat,,100.00", "MUG-2,Shop,Mug,Black,,vat,,100.00"]);
  });

  it("changes nothing when imported again", async () => {
    const answer = await send(
      "apply",
      ["MUG-1,Shop,Mug,White,,vat,,100", "MUG-2,Shop,Mug,,,,,100.00"],
      session,
      "2027-03-01",
    );
    expect(answer).toMatchObject({ body: { data: { rows: [{ outcome: "unchanged" }, { outcome: "unchanged" }] } } });
    expect(await pricesOf("MUG-1")).toEqual([{ price: 10_000, effectiveFrom: DATE }]);
  });

  it("updates the SKU and its product, and adds a changed price from the chosen date", async () => {
    const lines = ["MUG-1,Gifts,Big mug,Cream,222,,,120.50", "MUG-2,Gifts,Big mug,,,,,"];
    const answer = await send("apply", lines, session, "2027-03-01");
    expect(answer).toMatchObject({ body: { data: { rows: [{ outcome: "changed" }, { outcome: "changed" }] } } });
    const gifts = Named.parse(await get("/pos/categories")).data.find((category) => category.name === "Gifts");
    expect((await productsOf()).find((product) => product.name === "Big mug")).toMatchObject({
      categoryId: gifts?.id,
      skus: [
        { code: "MUG-1", variant: "Cream", barcode: "222" },
        { code: "MUG-2", variant: "Black" },
      ],
    });
    expect(await pricesOf("MUG-1")).toEqual([
      { price: 12_050, effectiveFrom: "2027-03-01" },
      { price: 10_000, effectiveFrom: DATE },
    ]);
    expect(await pricesOf("MUG-2")).toEqual([{ price: 10_000, effectiveFrom: DATE }]);
  });
});

describe("a file with a refused row", () => {
  beforeAll(async () => {
    await send("apply", ["PEN-1,Office,Pen,,999,vat,,10"]);
  });

  it.each([
    { line: "BAD-1,Office,Ink,,,nope,,5", reason: "No tax class has the key nope" },
    { line: "BAD-2,Office,Ink,,,,,5", reason: "A new SKU needs a tax class" },
    { line: "BAD-3,Office,Ink,,,vat,,5.005", reason: "Write the price as an amount such as 150.00" },
    { line: "BAD-4,Office,Ink,,,vat,,-5", reason: "Write the price as an amount such as 150.00" },
    { line: "BAD-5,,Ink,,,vat,,5", reason: "A row needs a category" },
    { line: "BAD-6,Office,Ink,,999,vat,,5", reason: "Another active SKU has this barcode" },
    { line: "BAD-7,Office,Ink,,,vat,staff,5", reason: "Customer rule is none, any or person" },
    { line: "PEN-1,Office,Pen,,,vat,,11", reason: "This SKU already has a price from that date" },
  ])("says why: $reason", async ({ line, reason }) => {
    expect(await send("preview", [line])).toMatchObject({
      status: 200,
      body: { data: { rows: [{ outcome: "refused", notes: [reason] }] } },
    });
  });

  it("refuses a code the file repeats", async () => {
    const answer = await send("preview", ["DUP-1,Office,Ink,,,vat,,5", "DUP-1,Office,Ink,,,vat,,6"]);
    expect(answer).toMatchObject({ body: { data: { rows: [{ outcome: "created" }, { outcome: "refused" }] } } });
  });

  it("is applied not at all", async () => {
    const answer = await send("apply", ["NEW-1,Fresh,Ruler,,,vat,,5", "BAD-1,Office,Ink,,,nope,,5"]);
    expect(answer).toMatchObject({ status: 422, body: { error: { code: "IMPORT_ROWS_REFUSED" } } });
    expect(await categoriesOf()).not.toContain("Fresh");
    expect((await productsOf()).map((product) => product.name)).not.toContain("Ruler");
  });
});

describe("a price that would break a bundle", () => {
  it("refuses the row", async () => {
    const setup = ["SET-1,Sets,Set,,,vat,,100", "PART-1,Sets,Part,,,vat,,50", "PART-2,Sets,Other,,,vat,,50"];
    await send("apply", setup, session, "2027-01-01");
    const skus = (await productsOf()).flatMap((product) => product.skus);
    const idOf = (code: string) => skus.find((sku) => sku.code === code)?.id ?? "";
    const bundle = await session.call("POST", `/pos/skus/${idOf("SET-1")}/bundle`, {
      allOrNothing: true,
      components: [
        { skuId: idOf("PART-1"), pricing: "fixed", quantity: 1 },
        { skuId: idOf("PART-2"), pricing: "share", quantity: 1 },
      ],
    });
    expect(bundle).toMatchObject({ status: 201 });
    const answer = await send("preview", ["PART-1,Sets,Part,,,,,101"], session, "2027-03-01");
    expect(answer).toMatchObject({ body: { data: { rows: [{ outcome: "refused" }] } } });
    const both = await send("preview", ["PART-1,Sets,Part,,,,,101", "SET-1,Sets,Set,,,,,200"], session, "2027-03-01");
    expect(both).toMatchObject({ body: { data: { rows: [{ outcome: "changed" }, { outcome: "changed" }] } } });
  });
});

describe("a file that cannot be read", () => {
  const post = (csv: string, body: Body = {}) =>
    session.call("POST", "/pos/imports", { kind: "catalogue", mode: "preview", effectiveFrom: DATE, csv, ...body });
  const rows = (count: number) =>
    [HEADER, ...Array.from({ length: count }, (_, index) => `R-${index},Bulk,Item ${index},,,vat,,1`)].join("\n");

  it.each([
    { csv: "", reason: "empty" },
    { csv: HEADER, reason: "no rows" },
    { csv: "sku_code,category\nA,B", reason: "no product column" },
    { csv: "sku_code,category,product,prise\nA,B,C,1", reason: "an unknown column" },
    { csv: 'sku_code,category,product\nA,B,"C', reason: "an unclosed quote" },
  ])("is refused when it has $reason", async ({ csv }) => {
    expect(await post(csv)).toMatchObject({ status: 422, body: { error: { code: "IMPORT_FILE_INVALID" } } });
  });

  it("takes 1,000 rows and refuses one more", async () => {
    expect(await post(rows(1000))).toMatchObject({ status: 200 });
    expect(await post(rows(1001))).toMatchObject({ status: 422, body: { error: { code: "IMPORT_FILE_INVALID" } } });
  });
});

describe("another tenant", () => {
  it("has its own SKU codes", async () => {
    const other = await signedIn("Birch", "birch@example.com");
    const answer = await send("apply", ["CAP-1,Shop,Their cap,,,vat,,9"], other);
    expect(answer).toMatchObject({ body: { data: { rows: [{ outcome: "created" }] } } });
    expect((await productsOf(other)).map((product) => product.name)).toEqual(["Their cap"]);
    expect((await productsOf()).map((product) => product.name)).toContain("Cap");
  });
});

describe("an import with no tax class of its own", () => {
  it("cannot borrow another tenant's", async () => {
    const tenant = await test.addTenant("Cedar", "cedar@example.com");
    const bare = await test.signIn("cedar@example.com");
    await bare.call("PUT", "/me/tenant", { tenantId: tenant.tenantId });
    const answer = await send("preview", ["A-1,Shop,Thing,,,vat,,1"], bare);
    expect(answer).toMatchObject({ body: { data: { rows: [{ outcome: "refused" }] } } });
    expect(Created.safeParse(await get("/pos/products", bare)).success).toBe(false);
  });
});
