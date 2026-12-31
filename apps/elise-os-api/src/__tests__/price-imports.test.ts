import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { z } from "zod";

import { openTestApp, type TestApp } from "./harness.ts";

type Session = Awaited<ReturnType<TestApp["signIn"]>>;

let test: TestApp;
let session: Session;
let standardId: string;
let happyId: string;

const HEADER = "price_list,sku_code,price,customer_group,channel";
const DATE = "2027-02-01";

const Created = z.object({ data: z.object({ id: z.uuid() }) });
const Lists = z.object({ data: z.array(z.object({ id: z.uuid(), standard: z.boolean() })) });
const Rows = z.object({
  data: z.array(
    z.object({
      skuCode: z.string(),
      price: z.number(),
      effectiveFrom: z.string(),
      customerGroupId: z.uuid().nullable(),
      channelId: z.uuid().nullable(),
    }),
  ),
});

const create = async (path: string, body: Parameters<Session["call"]>[2]) =>
  Created.parse((await session.call("POST", path, body)).body).data.id;

const send = (mode: "preview" | "apply", lines: string[], effectiveFrom = DATE) =>
  session.call("POST", "/pos/imports", { kind: "prices", mode, effectiveFrom, csv: [HEADER, ...lines].join("\n") });

const rowsOf = async (listId: string, code: string) => {
  const rows = Rows.parse((await session.call("GET", `/pos/price-lists/${listId}/price-rows`)).body).data;
  return rows.filter((row) => row.skuCode === code);
};

beforeAll(async () => {
  test = await openTestApp();
  const tenant = await test.addTenant("Acme", "acme@example.com");
  session = await test.signIn("acme@example.com");
  await session.call("PUT", "/me/tenant", { tenantId: tenant.tenantId });
  await create("/pos/tax-classes", { key: "vat", name: "VAT" });
  const csv = ["sku_code,category,product,tax_class", "TEA,Drinks,Tea,vat", "CAP,Shop,Cap,vat"].join("\n");
  await session.call("POST", "/pos/imports", { kind: "catalogue", mode: "apply", effectiveFrom: DATE, csv });
  await create("/customer-groups", { key: "member", name: "Member" });
  await create("/pos/channels", { key: "online", name: "Online" });
  happyId = await create("/pos/price-lists", { name: "Happy hour", priority: 1 });
  const lists = Lists.parse((await session.call("GET", "/pos/price-lists")).body).data;
  standardId = lists.find((list) => list.standard)?.id ?? "";
});

afterAll(async () => {
  await test.close();
});

describe("a price file", () => {
  const file = [
    "Standard,TEA,19.99,,",
    "Happy hour,TEA,15,,",
    "Standard,TEA,18,member,",
    "Standard,TEA,17,,online",
    "Standard,TEA,16,member,online",
  ];

  it("is previewed row by row and writes nothing", async () => {
    const answer = await send("preview", file);
    expect(answer).toMatchObject({
      status: 200,
      body: { data: { applied: false, rows: file.map((_, index) => ({ line: index + 2, outcome: "created" })) } },
    });
    expect(await rowsOf(standardId, "TEA")).toEqual([]);
  });

  it("is applied to each list, group and channel in exact minor units", async () => {
    expect(await send("apply", file)).toMatchObject({ status: 200, body: { data: { applied: true } } });
    const standard = await rowsOf(standardId, "TEA");
    expect(standard.map((row) => row.price).toSorted((a, b) => a - b)).toEqual([1600, 1700, 1800, 1999]);
    expect(standard.find((row) => row.price === 1999)).toMatchObject({ customerGroupId: null, channelId: null });
    expect(await rowsOf(happyId, "TEA")).toMatchObject([{ price: 1500, effectiveFrom: DATE }]);
  });

  it("adds no price row for an unchanged price", async () => {
    const answer = await send("apply", file, "2027-03-01");
    expect(answer).toMatchObject({ body: { data: { rows: file.map(() => ({ outcome: "unchanged" })) } } });
    expect(await rowsOf(standardId, "TEA")).toHaveLength(4);
    expect(await rowsOf(happyId, "TEA")).toHaveLength(1);
  });

  it("adds a changed price from the chosen date", async () => {
    const answer = await send("apply", ["Happy hour,TEA,14.50,,"], "2027-03-01");
    expect(answer).toMatchObject({ body: { data: { rows: [{ outcome: "changed" }] } } });
    expect(await rowsOf(happyId, "TEA")).toMatchObject([
      { price: 1450, effectiveFrom: "2027-03-01" },
      { price: 1500, effectiveFrom: DATE },
    ]);
  });
});

describe("a price row that cannot be written", () => {
  it.each([
    { line: "Nope,CAP,5,,", reason: "No price list is named Nope" },
    { line: "Standard,NOPE,5,,", reason: "No SKU has the code NOPE" },
    { line: "Standard,CAP,5,nope,", reason: "No customer group has the key nope" },
    { line: "Standard,CAP,5,,nope", reason: "No channel has the key nope" },
    { line: ",CAP,5,,", reason: "A row needs a price list" },
    { line: "Standard,CAP,,,", reason: "A row needs a price" },
    { line: "Standard,CAP,5.005,,", reason: "Write the price as an amount such as 150.00" },
    { line: "Happy hour,TEA,99,,", reason: "This SKU already has a price from that date" },
  ])("is refused: $reason", async ({ line, reason }) => {
    expect(await send("preview", [line])).toMatchObject({
      status: 200,
      body: { data: { rows: [{ outcome: "refused", notes: [reason] }] } },
    });
  });

  it("is refused when the file prices the same sale twice", async () => {
    const answer = await send("preview", ["Standard,CAP,5,,", "Standard,CAP,6,,"]);
    expect(answer).toMatchObject({ body: { data: { rows: [{ outcome: "created" }, { outcome: "refused" }] } } });
  });

  it("is refused when a group and a channel price could match one sale", async () => {
    const answer = await send("preview", ["Standard,CAP,5,member,", "Standard,CAP,6,,online"]);
    expect(answer).toMatchObject({ body: { data: { rows: [{ outcome: "refused" }, { outcome: "refused" }] } } });
  });

  it("stops every row of the file from being written", async () => {
    const answer = await send("apply", ["Standard,CAP,5,,", "Standard,NOPE,5,,"]);
    expect(answer).toMatchObject({ status: 422, body: { error: { code: "IMPORT_ROWS_REFUSED" } } });
    expect(await rowsOf(standardId, "CAP")).toEqual([]);
  });

  it("is refused when it would put a bundle below its fixed parts", async () => {
    const csv = [
      "sku_code,category,product,tax_class,price",
      "SET,Sets,Set,vat,100",
      "PART,Sets,Part,vat,50",
      "EXTRA,Sets,Extra,vat,50",
    ].join("\n");
    await session.call("POST", "/pos/imports", { kind: "catalogue", mode: "apply", effectiveFrom: "2027-01-01", csv });
    const Listed = z.object({
      data: z.array(z.object({ skus: z.array(z.object({ id: z.uuid(), code: z.string() })) })),
    });
    const skus = Listed.parse((await session.call("GET", "/pos/products")).body).data.flatMap((found) => found.skus);
    const idOf = (code: string) => skus.find((sku) => sku.code === code)?.id ?? "";
    const bundle = await session.call("POST", `/pos/skus/${idOf("SET")}/bundle`, {
      allOrNothing: true,
      components: [
        { skuId: idOf("PART"), pricing: "fixed", quantity: 1 },
        { skuId: idOf("EXTRA"), pricing: "share", quantity: 1 },
      ],
    });
    expect(bundle).toMatchObject({ status: 201 });
    expect(await send("preview", ["Standard,PART,101,,"])).toMatchObject({
      body: { data: { rows: [{ outcome: "refused" }] } },
    });
  });
});

describe("a price file that cannot be read", () => {
  it("is refused without its needed columns", async () => {
    const body = { kind: "prices", mode: "preview", effectiveFrom: DATE, csv: "sku_code,price\nCAP,1" };
    expect(await session.call("POST", "/pos/imports", body)).toMatchObject({
      status: 422,
      body: { error: { code: "IMPORT_FILE_INVALID" } },
    });
  });
});
