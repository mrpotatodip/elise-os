import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { z } from "zod";

import { openTestApp, type TestApp } from "./harness.ts";

type Tenant = Awaited<ReturnType<TestApp["addTenant"]>>;
type Session = Awaited<ReturnType<TestApp["signIn"]>>;
type Body = Parameters<Session["call"]>[2];

let test: TestApp;
let acme: Tenant;
let session: Session;

const ALL_DAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun", "holiday"];

const Created = z.object({ data: z.object({ id: z.uuid() }) });
const PriceLists = z.object({ data: z.array(z.looseObject({ id: z.uuid(), standard: z.boolean() })) });

const signedIn = async (tenant: Tenant, email: string) => {
  const signed = await test.signIn(email);
  await signed.call("PUT", "/me/tenant", { tenantId: tenant.tenantId });
  return signed;
};

const create = async (as: Session, path: string, body: Body) => {
  const answer = await as.call("POST", path, body);
  expect(answer).toMatchObject({ status: 201 });
  return Created.parse(answer.body).data.id;
};

beforeAll(async () => {
  test = await openTestApp();
  acme = await test.addTenant("Acme", "acme@example.com");
  session = await signedIn(acme, "acme@example.com");
});

afterAll(async () => {
  await test.close();
});

describe("a new tenant", () => {
  it("has one standard price list: always on, lowest priority, every store and every day", async () => {
    expect(await session.call("GET", "/pos/price-lists")).toMatchObject({
      status: 200,
      body: {
        data: [
          {
            standard: true,
            priority: 0,
            active: true,
            archived: false,
            validFrom: null,
            validTo: null,
            days: ALL_DAYS,
            window: null,
            storeIds: null,
          },
        ],
      },
    });
  });
});

describe("a price list", () => {
  it("keeps its priority, dates, days, time window and named stores", async () => {
    const sent = {
      name: "Twilight",
      priority: 20,
      validFrom: "2027-01-01",
      validTo: "2027-03-31",
      days: ["sat", "sun", "holiday"],
      window: { start: 960, end: 1140 },
      storeIds: [acme.storeId],
    };
    const id = await create(session, "/pos/price-lists", sent);
    const { data } = PriceLists.parse((await session.call("GET", "/pos/price-lists")).body);
    expect(data.filter((list) => list.id === id)).toMatchObject([
      { id, ...sent, standard: false, active: true, archived: false },
    ]);
  });
});

const listsOf = async (as: Session) => PriceLists.parse((await as.call("GET", "/pos/price-lists")).body).data;

const standardListOf = async (as: Session) => {
  const standard = (await listsOf(as)).find((list) => list.standard);
  return z.uuid().parse(standard?.id);
};

describe("the standard price list", () => {
  it.each([
    { change: "deactivated", body: () => ({ active: false }) },
    { change: "archived", body: () => ({ archived: true }) },
    { change: "given another priority", body: () => ({ priority: 5 }) },
    { change: "limited to stores", body: () => ({ storeIds: [acme.storeId] }) },
    { change: "limited to some days", body: () => ({ days: ["mon"] }) },
  ])("cannot be $change", async ({ body }) => {
    const id = await standardListOf(session);
    expect(await session.call("PATCH", `/pos/price-lists/${id}`, body())).toMatchObject({
      status: 409,
      body: { data: null, error: { code: "STANDARD_PRICE_LIST" } },
    });
    expect((await listsOf(session)).find((list) => list.standard)).toMatchObject({
      active: true,
      archived: false,
      priority: 0,
      storeIds: null,
      days: ALL_DAYS,
    });
  });

  it("has no delete route", async () => {
    const id = await standardListOf(session);
    expect(await session.call("DELETE", `/pos/price-lists/${id}`)).toMatchObject({ status: 404 });
    expect(await standardListOf(session)).toBe(id);
  });

  it("can be renamed", async () => {
    const id = await standardListOf(session);
    expect(await session.call("PATCH", `/pos/price-lists/${id}`, { name: "Rack rate" })).toMatchObject({
      status: 200,
      body: { data: { id, name: "Rack rate", standard: true } },
    });
  });
});

const addSku = async (as: Session, code: string, extra: Record<string, boolean> = {}) => {
  const categoryId = await create(as, "/pos/categories", { name: `${code} category` });
  const taxClassId = await create(as, "/pos/tax-classes", { key: code, name: `${code} tax` });
  const productId = await create(as, "/pos/products", { categoryId, name: code });
  return create(as, `/pos/products/${productId}/skus`, { code, taxClassId, ...extra });
};

const addPrice = (as: Session, listId: string, skuId: string, price: number, extra: Body = {}) =>
  create(as, `/pos/price-lists/${listId}/price-rows`, { skuId, price, effectiveFrom: "2027-01-01", ...extra });

const quote = (as: Session, params: Record<string, string>) =>
  as.call("GET", `/pos/quote?${new URLSearchParams(params)}`);

const FRIDAY_10AM = "2027-01-15T10:00:00+08:00";
const SATURDAY_10AM = "2027-01-16T10:00:00+08:00";

const Quoted = z.object({ data: z.object({ priceDataVersion: z.number() }) });

describe("a quote", () => {
  it("gives the price, the row used, the standard price and the price data version", async () => {
    const skuId = await addSku(session, "QUOTE-1");
    const standardListId = await standardListOf(session);
    const rowId = await addPrice(session, standardListId, skuId, 30000);
    const answer = await quote(session, { skuId, storeId: acme.storeId, soldAt: FRIDAY_10AM });
    expect(answer).toMatchObject({
      status: 200,
      body: {
        data: {
          skuId,
          unitPrice: 30000,
          priceRowId: rowId,
          priceListId: standardListId,
          standardPrice: 30000,
          standardRowId: rowId,
        },
      },
    });
    expect(Quoted.parse(answer.body).data.priceDataVersion).toBeGreaterThan(0);
  });

  it("prices an add-on, which is what a modifier choice costs", async () => {
    const skuId = await addSku(session, "QUOTE-EGG", { soldAlone: false });
    await addPrice(session, await standardListOf(session), skuId, 2500);
    expect(await quote(session, { skuId, storeId: acme.storeId, soldAt: FRIDAY_10AM })).toMatchObject({
      status: 200,
      body: { data: { unitPrice: 2500 } },
    });
  });
});

describe("the time a quote prices for", () => {
  let skuId: string;

  beforeAll(async () => {
    skuId = await addSku(session, "TIME-1");
    await addPrice(session, await standardListOf(session), skuId, 30000);
    const weekend = await create(session, "/pos/price-lists", { name: "Weekend", priority: 2, days: ["sat", "sun"] });
    await addPrice(session, weekend, skuId, 35000);
  });

  it.each([
    { given: "a service time on Saturday, sold on Friday", soldAt: FRIDAY_10AM, serviceTime: SATURDAY_10AM },
    { given: "no service time, sold on a Saturday the server is not on", soldAt: SATURDAY_10AM, serviceTime: null },
  ])("is the service time, else the time of sale: $given", async ({ soldAt, serviceTime }) => {
    const times = serviceTime === null ? { soldAt } : { soldAt, serviceTime };
    expect(await quote(session, { skuId, storeId: acme.storeId, ...times })).toMatchObject({
      status: 200,
      body: { data: { unitPrice: 35000, standardPrice: 30000 } },
    });
  });

  it("refuses a quote with no time of sale", async () => {
    expect(await quote(session, { skuId, storeId: acme.storeId })).toMatchObject({
      status: 400,
      body: { error: { code: "VALIDATION_ERROR" } },
    });
  });
});

describe("a SKU with no standard row for the sale", () => {
  it.each([
    { has: "no row at all", row: null },
    { has: "a standard row that is not in force yet", row: { effectiveFrom: "2027-02-01" } },
  ])("is reported unsellable when it has $has", async ({ has, row }) => {
    const skuId = await addSku(session, `UNSOLD ${has}`);
    if (row !== null) await addPrice(session, await standardListOf(session), skuId, 100, row);
    const promo = await create(session, "/pos/price-lists", { name: `Promo ${has}`, priority: 9 });
    await addPrice(session, promo, skuId, 90);
    expect(await quote(session, { skuId, storeId: acme.storeId, soldAt: FRIDAY_10AM })).toMatchObject({
      status: 409,
      body: { data: null, error: { code: "NO_STANDARD_PRICE" } },
    });
  });
});

const HOLIDAY_FRIDAY_10AM = "2027-01-22T10:00:00+08:00";

const addStore = async (tenant: Tenant, label: string) => {
  const storeId = test.deps.newId<"Store">();
  await test.query(sql`
    insert into tenant_stores (tenant_id, id, name, timezone, day_cutoff_minutes)
    values (${tenant.tenantId}, ${storeId}, ${label}, 'Asia/Manila', 240)`);
  return storeId;
};

describe("a store's holidays", () => {
  it("make a given date match the holiday lists and no weekday list", async () => {
    const storeId = await addStore(acme, "Holiday store");
    const skuId = await addSku(session, "HOL-1");
    await addPrice(session, await standardListOf(session), skuId, 30000);
    const lists = [
      { name: "Fridays", priority: 8, days: ["fri"], price: 28000 },
      { name: "Holidays", priority: 7, days: ["holiday"], price: 36000 },
    ];
    for (const { price, ...list } of lists) {
      await addPrice(session, await create(session, "/pos/price-lists", list), skuId, price);
    }
    const at = { skuId, storeId, soldAt: HOLIDAY_FRIDAY_10AM };
    expect(await quote(session, at)).toMatchObject({ body: { data: { unitPrice: 28000 } } });
    expect(await session.call("PUT", `/stores/${storeId}/holidays/2027-01-22`, { name: "Founding day" })).toMatchObject(
      {
        status: 200,
        body: { data: { date: "2027-01-22", name: "Founding day" } },
      },
    );
    expect(await quote(session, at)).toMatchObject({ body: { data: { unitPrice: 36000 } } });
    expect((await session.call("GET", `/stores/${storeId}`)).body).toMatchObject({
      data: { holidays: [{ date: "2027-01-22", name: "Founding day" }] },
    });
  });

  it("can be renamed by giving the date again", async () => {
    const storeId = await addStore(acme, "Renaming store");
    await session.call("PUT", `/stores/${storeId}/holidays/2027-06-12`, { name: "Independance Day" });
    await session.call("PUT", `/stores/${storeId}/holidays/2027-06-12`, { name: "Independence Day" });
    expect((await session.call("GET", `/stores/${storeId}`)).body).toMatchObject({
      data: { holidays: [{ date: "2027-06-12", name: "Independence Day" }] },
    });
  });

  it("can be removed, so the date prices as its weekday again", async () => {
    const storeId = await addStore(acme, "Removing store");
    const skuId = await addSku(session, "HOL-2");
    await addPrice(session, await standardListOf(session), skuId, 30000);
    const holidays = await create(session, "/pos/price-lists", { name: "Removed", priority: 9, days: ["holiday"] });
    await addPrice(session, holidays, skuId, 36000);
    const holiday = `/stores/${storeId}/holidays/2027-01-22`;
    await session.call("PUT", holiday, { name: "Founding day" });

    expect(await session.call("DELETE", holiday)).toMatchObject({
      status: 200,
      body: { data: { date: "2027-01-22", name: "Founding day" }, error: null },
    });
    expect((await session.call("GET", `/stores/${storeId}`)).body).toMatchObject({ data: { holidays: [] } });
    expect(await quote(session, { skuId, storeId, soldAt: HOLIDAY_FRIDAY_10AM })).not.toMatchObject({
      body: { data: { unitPrice: 36000 } },
    });

    await session.call("PUT", holiday, { name: "Founding day again" });
    expect((await session.call("GET", `/stores/${storeId}`)).body).toMatchObject({
      data: { holidays: [{ date: "2027-01-22", name: "Founding day again" }] },
    });
  });

  it.each(["2027-01-22", "2027-03-01"])("answer not found on removing %s, which is no holiday", async (date) => {
    const storeId = await addStore(acme, `Empty store ${date}`);
    if (date === "2027-01-22") {
      await session.call("PUT", `/stores/${storeId}/holidays/${date}`, { name: "Once" });
      await session.call("DELETE", `/stores/${storeId}/holidays/${date}`);
    }
    expect(await session.call("DELETE", `/stores/${storeId}/holidays/${date}`)).toMatchObject({
      status: 404,
      body: { error: { code: "NOT_FOUND", message: "Not found" } },
    });
  });

  it("refuse a date that is not on the calendar", async () => {
    expect(await session.call("PUT", `/stores/${acme.storeId}/holidays/2027-02-30`, { name: "No" })).toMatchObject({
      status: 400,
      body: { error: { code: "VALIDATION_ERROR" } },
    });
  });
});

describe("a list limited to named stores", () => {
  it("prices at those stores and no other", async () => {
    const [named, unnamed] = [await addStore(acme, "Named store"), await addStore(acme, "Unnamed store")];
    const skuId = await addSku(session, "LIMITED-1");
    await addPrice(session, await standardListOf(session), skuId, 30000);
    const listId = await create(session, "/pos/price-lists", { name: "Here only", priority: 6, storeIds: [named] });
    await addPrice(session, listId, skuId, 20000);
    const soldAt = FRIDAY_10AM;
    expect(await quote(session, { skuId, storeId: named, soldAt })).toMatchObject({
      body: { data: { unitPrice: 20000 } },
    });
    expect(await quote(session, { skuId, storeId: unnamed, soldAt })).toMatchObject({
      body: { data: { unitPrice: 30000 } },
    });
  });
});

describe("the price data version", () => {
  let skuId: string;
  let listId: string;

  const version = async () => {
    const answer = await quote(session, { skuId, storeId: acme.storeId, soldAt: FRIDAY_10AM });
    return Quoted.parse(answer.body).data.priceDataVersion;
  };

  beforeAll(async () => {
    skuId = await addSku(session, "VERSION-1");
    await addPrice(session, await standardListOf(session), skuId, 30000);
    listId = await create(session, "/pos/price-lists", { name: "Versioned", priority: 2 });
  });

  it.each([
    {
      change: "a new price list",
      make: () => create(session, "/pos/price-lists", { name: "Another", priority: 2 }),
    },
    { change: "an edited price list", make: () => session.call("PATCH", `/pos/price-lists/${listId}`, { name: "V2" }) },
    { change: "a new price row", make: () => addPrice(session, listId, skuId, 100) },
    {
      change: "a new holiday",
      make: () => session.call("PUT", `/stores/${acme.storeId}/holidays/2027-12-25`, { name: "Christmas" }),
    },
    { change: "a removed holiday", make: () => session.call("DELETE", `/stores/${acme.storeId}/holidays/2027-12-25`) },
  ])("goes up with $change", async ({ make }) => {
    const before = await version();
    await make();
    expect(await version()).toBeGreaterThan(before);
  });
});

const addBundle = async (bundleSkuId: string, skuId: string, pricing: "fixed" | "share") => {
  await test.query(sql`insert into pos_bundles (tenant_id, sku_id) values (${acme.tenantId}, ${bundleSkuId})
    on conflict do nothing`);
  await test.query(sql`insert into pos_bundle_components (tenant_id, bundle_sku_id, position, sku_id, quantity, pricing)
    values (${acme.tenantId}, ${bundleSkuId}, ${pricing === "fixed" ? 1 : 2}, ${skuId}, 1, ${pricing})`);
};

describe("a quote for a bundle", () => {
  it.each([
    { when: "a component has no standard price", fee: null, expected: "NO_STANDARD_PRICE" },
    { when: "its price is below its fixed parts", fee: 2000, expected: "BUNDLE_BELOW_FIXED_PARTS" },
  ])("is refused when $when", async ({ when, fee, expected }) => {
    const standardListId = await standardListOf(session);
    const [bundleSkuId, feeSkuId, goodsSkuId] = [
      await addSku(session, `SET ${when}`),
      await addSku(session, `FEE ${when}`),
      await addSku(session, `GOODS ${when}`),
    ];
    await addPrice(session, standardListId, bundleSkuId, 1000);
    await addPrice(session, standardListId, goodsSkuId, 500);
    if (fee !== null) await addPrice(session, standardListId, feeSkuId, fee);
    await addBundle(bundleSkuId, feeSkuId, "fixed");
    await addBundle(bundleSkuId, goodsSkuId, "share");
    const sale = { skuId: bundleSkuId, storeId: acme.storeId, soldAt: FRIDAY_10AM };
    expect(await quote(session, sale)).toMatchObject({ status: 409, body: { error: { code: expected } } });
  });
});

const Channels = z.object({ data: z.array(z.object({ id: z.uuid(), key: z.string(), name: z.string() })) });

const channelsOf = async (as: Session) => Channels.parse((await as.call("GET", "/pos/channels")).body).data;

const addCustomerGroup = async (tenant: Tenant, key: string) => {
  const id = test.deps.newId<"CustomerGroup">();
  await test.query(
    sql`insert into party_customer_groups (tenant_id, id, key, name) values (${tenant.tenantId}, ${id}, ${key}, ${key})`,
  );
  return id;
};

describe("channels", () => {
  it("start with the counter", async () => {
    expect(await channelsOf(session)).toMatchObject([{ key: "counter", name: "Counter" }]);
  });

  it("can be added, once per key", async () => {
    const takeout = { key: "takeout", name: "Takeout" };
    const id = await create(session, "/pos/channels", takeout);
    expect(await channelsOf(session)).toContainEqual({ id, ...takeout });
    expect(await session.call("POST", "/pos/channels", takeout)).toMatchObject({
      status: 409,
      body: { error: { code: "CHANNEL_KEY_TAKEN" } },
    });
  });
});

describe("a quote for a customer group and a channel", () => {
  it("uses the row for them", async () => {
    const skuId = await addSku(session, "GROUP-1");
    const standardListId = await standardListOf(session);
    const customerGroupId = await addCustomerGroup(acme, "member");
    const channelId = (await channelsOf(session)).find((channel) => channel.key === "counter")?.id ?? "";
    await addPrice(session, standardListId, skuId, 30000);
    await addPrice(session, standardListId, skuId, 25000, { customerGroupId });
    await addPrice(session, standardListId, skuId, 24000, { customerGroupId, channelId });
    const sale = { skuId, storeId: acme.storeId, soldAt: FRIDAY_10AM };
    expect(await quote(session, { ...sale, customerGroupId })).toMatchObject({ body: { data: { unitPrice: 25000 } } });
    expect(await quote(session, { ...sale, customerGroupId, channelId })).toMatchObject({
      body: { data: { unitPrice: 24000 } },
    });
  });

  it("refuses a row that could match the same sale as another row", async () => {
    const skuId = await addSku(session, "TIE-1");
    const standardListId = await standardListOf(session);
    const customerGroupId = await addCustomerGroup(acme, "senior");
    const channelId = await create(session, "/pos/channels", { key: "delivery", name: "Delivery" });
    await addPrice(session, standardListId, skuId, 25000, { customerGroupId });
    const row = { skuId, price: 20000, effectiveFrom: "2027-01-01", channelId };
    expect(await session.call("POST", `/pos/price-lists/${standardListId}/price-rows`, row)).toMatchObject({
      status: 409,
      body: { error: { code: "PRICE_ROW_TIE" } },
    });
  });

  it("refuses a second row for the same start", async () => {
    const skuId = await addSku(session, "TWICE-1");
    const standardListId = await standardListOf(session);
    await addPrice(session, standardListId, skuId, 25000);
    const row = { skuId, price: 26000, effectiveFrom: "2027-01-01" };
    expect(await session.call("POST", `/pos/price-lists/${standardListId}/price-rows`, row)).toMatchObject({
      status: 409,
      body: { error: { code: "PRICE_ROW_EXISTS" } },
    });
  });
});

describe("a price or holiday change", () => {
  it("writes an audit row, naming the staff member", async () => {
    const tenant = await test.addTenant("Audited", "audited@example.com");
    const writer = await signedIn(tenant, "audited@example.com");
    const skuId = await addSku(writer, "AUDIT-1");
    const listId = await create(writer, "/pos/price-lists", { name: "Audited", priority: 2 });
    await writer.call("PATCH", `/pos/price-lists/${listId}`, { priority: 3 });
    await addPrice(writer, listId, skuId, 100);
    await writer.call("PUT", `/stores/${tenant.storeId}/holidays/2027-12-25`, { name: "Christmas" });
    const rows = await test.query(sql`
      select table_name, action from audit_log
      where tenant_id = ${tenant.tenantId} and staff_id = ${tenant.managerId}
        and table_name in ('pos_price_lists', 'pos_price_rows', 'tenant_store_holidays') order by id`);
    expect(rows).toEqual([
      { table_name: "pos_price_lists", action: "insert" },
      { table_name: "pos_price_lists", action: "update" },
      { table_name: "pos_price_rows", action: "insert" },
      { table_name: "tenant_store_holidays", action: "insert" },
    ]);
  });
});

const catalogueOf = async (tenant: Tenant, as: Session, label: string) => ({
  storeId: tenant.storeId,
  skuId: await addSku(as, label),
  listId: await create(as, "/pos/price-lists", { name: label, priority: 2 }),
  channelId: await create(as, "/pos/channels", { key: label, name: label }),
  customerGroupId: await addCustomerGroup(tenant, label),
});

describe("another tenant's price IDs answer not found", () => {
  const notFound = { status: 404, body: { data: null, error: { code: "NOT_FOUND", message: "Not found" } } };
  let other: Session;
  let theirs: Awaited<ReturnType<typeof catalogueOf>>;
  let mine: Awaited<ReturnType<typeof catalogueOf>>;

  beforeAll(async () => {
    const tenant = await test.addTenant("Elsewhere", "elsewhere@example.com");
    other = await signedIn(tenant, "elsewhere@example.com");
    theirs = await catalogueOf(tenant, other, "THEIRS");
    mine = await catalogueOf(acme, session, "MINE");
    await addPrice(session, await standardListOf(session), mine.skuId, 100);
  });

  const row = (listId: string, extra: Record<string, string>) =>
    session.call("POST", `/pos/price-lists/${listId}/price-rows`, {
      skuId: mine.skuId,
      price: 1,
      effectiveFrom: "2027-02-01",
      ...extra,
    });
  const myQuote = (extra: Record<string, string>) =>
    quote(session, { skuId: mine.skuId, storeId: mine.storeId, soldAt: FRIDAY_10AM, ...extra });

  it.each([
    {
      route: "PATCH a price list",
      send: () => session.call("PATCH", `/pos/price-lists/${theirs.listId}`, { priority: 9 }),
    },
    {
      route: "POST a price list at their store",
      send: () => session.call("POST", "/pos/price-lists", { name: "Stray", priority: 2, storeIds: [theirs.storeId] }),
    },
    {
      route: "PATCH my price list to their store",
      send: () => session.call("PATCH", `/pos/price-lists/${mine.listId}`, { storeIds: [theirs.storeId] }),
    },
    {
      route: "GET the rows of their list",
      send: () => session.call("GET", `/pos/price-lists/${theirs.listId}/price-rows`),
    },
    { route: "POST a price row on their list", send: () => row(theirs.listId, {}) },
    { route: "POST a price row for their SKU", send: () => row(mine.listId, { skuId: theirs.skuId }) },
    {
      route: "POST a price row for their customer group",
      send: () => row(mine.listId, { customerGroupId: theirs.customerGroupId }),
    },
    { route: "POST a price row for their channel", send: () => row(mine.listId, { channelId: theirs.channelId }) },
    { route: "GET a quote for their SKU", send: () => myQuote({ skuId: theirs.skuId }) },
    { route: "GET a quote at their store", send: () => myQuote({ storeId: theirs.storeId }) },
    { route: "GET a quote for their customer group", send: () => myQuote({ customerGroupId: theirs.customerGroupId }) },
    { route: "GET a quote for their channel", send: () => myQuote({ channelId: theirs.channelId }) },
    {
      route: "PUT a holiday on their store",
      send: () => session.call("PUT", `/stores/${theirs.storeId}/holidays/2027-12-25`, { name: "Stray" }),
    },
    {
      route: "DELETE a holiday on their store",
      send: () => session.call("DELETE", `/stores/${theirs.storeId}/holidays/2027-12-25`),
    },
  ])("on $route", async ({ send }) => {
    expect(await send()).toEqual(notFound);
  });

  it.each(["price-lists", "channels"])("and GET %s shows none of theirs", async (path) => {
    const answer = await session.call("GET", `/pos/${path}`);
    expect(answer.status).toBe(200);
    expect(JSON.stringify(answer.body)).not.toContain(path === "channels" ? theirs.channelId : theirs.listId);
  });

  it("and POST a channel adds it to my tenant only", async () => {
    const id = await create(session, "/pos/channels", { key: "stray", name: "Stray" });
    expect(await channelsOf(other)).not.toContainEqual(expect.objectContaining({ id }));
  });
});

describe("the rows of a price list", () => {
  it("name their SKU and say which are current, scheduled or past", async () => {
    const skuId = await addSku(session, "ROWS-1");
    const listId = await create(session, "/pos/price-lists", { name: "Rows", priority: 2 });
    const past = await addPrice(session, listId, skuId, 100, { effectiveFrom: "2027-01-01" });
    const current = await addPrice(session, listId, skuId, 200, { effectiveFrom: "2027-01-15" });
    const scheduled = await addPrice(session, listId, skuId, 300, { effectiveFrom: "2027-01-16" });
    const channelId = (await channelsOf(session)).find((channel) => channel.key === "counter")?.id ?? "";
    const counter = await addPrice(session, listId, skuId, 150, { channelId });
    const answer = await session.call("GET", `/pos/price-lists/${listId}/price-rows`);
    expect(answer).toMatchObject({
      status: 200,
      body: {
        data: expect.arrayContaining([
          expect.objectContaining({ id: past, price: 100, skuCode: "ROWS-1", productName: "ROWS-1", status: "past" }),
          expect.objectContaining({ id: current, price: 200, status: "current" }),
          expect.objectContaining({ id: scheduled, price: 300, status: "scheduled" }),
          expect.objectContaining({ id: counter, channelId, status: "current" }),
        ]),
      },
    });
    expect(z.object({ data: z.array(z.unknown()) }).parse(answer.body).data).toHaveLength(4);
  });
});

describe("an ordinary price list", () => {
  it("can be edited, deactivated and archived", async () => {
    const id = await create(session, "/pos/price-lists", { name: "Promo", priority: 3 });
    const change = { priority: 4, active: false, archived: true, window: { start: 0, end: 60 }, days: ["mon"] };
    expect(await session.call("PATCH", `/pos/price-lists/${id}`, change)).toMatchObject({
      status: 200,
      body: { data: { id, name: "Promo", ...change } },
    });
  });

  it.each([
    { rule: "no change at all", body: {} },
    { rule: "a window that ends when it starts", body: { window: { start: 60, end: 60 } } },
  ])("refuses $rule", async ({ rule, body }) => {
    const id = await create(session, "/pos/price-lists", { name: rule, priority: 3 });
    expect(await session.call("PATCH", `/pos/price-lists/${id}`, body)).toMatchObject({
      status: 400,
      body: { error: { code: "VALIDATION_ERROR" } },
    });
  });

  it("refuses dates that end before they start, even one date at a time", async () => {
    const id = await create(session, "/pos/price-lists", { name: "Season", priority: 3, validFrom: "2027-03-01" });
    expect(await session.call("PATCH", `/pos/price-lists/${id}`, { validTo: "2027-02-01" })).toMatchObject({
      status: 409,
      body: { error: { code: "PRICE_LIST_DATES" } },
    });
  });
});
