import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { z } from "zod";

import { openTestApp, type TestApp } from "./harness.ts";
import {
  addStaff,
  deviceHeaders,
  NOT_FOUND,
  pair,
  send,
  sessionAt,
  signedIn,
  type Manager,
  type Tenant,
} from "./terminal-harness.ts";

const SoldSchema = z.object({ data: z.object({ lines: z.array(z.looseObject({ orderId: z.uuid() })) }) });
type ManagerBody = Parameters<Manager["call"]>[2];
type Body = Parameters<typeof send>[3];

const CreatedSchema = z.object({ data: z.object({ id: z.uuid() }) });
const ListsAnswerSchema = z.object({ data: z.array(z.looseObject({ id: z.uuid(), standard: z.boolean() })) });

let test: TestApp;
let acme: Tenant;
let manager: Manager;
let cashier: string;
let shop: Shop;
let tills = 0;

const make = async (path: string, body: ManagerBody, by: Manager) => {
  const answer = await by.call("POST", path, body);
  expect(answer).toMatchObject({ status: 201 });
  return CreatedSchema.parse(answer.body).data.id;
};

const newShop = async (by: Manager, label: string) => {
  const categoryId = await make("/pos/categories", { name: `${label} category` }, by);
  const taxClassId = await make("/pos/tax-classes", { key: label, name: `${label} tax` }, by);
  const productId = await make("/pos/products", { categoryId, name: `${label} product` }, by);
  const { data } = ListsAnswerSchema.parse((await by.call("GET", "/pos/price-lists")).body);
  const standardListId = z.uuid().parse(data.find((list) => list.standard)?.id);
  let skus = 0;
  const price = (listId: string, skuId: string, amount: number) =>
    make(`/pos/price-lists/${listId}/price-rows`, { skuId, price: amount, effectiveFrom: "2026-01-01" }, by);
  const priced = async (amount: number, extra: Record<string, string | boolean> = {}) => {
    skus += 1;
    const skuId = await make(`/pos/products/${productId}/skus`, { code: `${label}-${skus}`, taxClassId, ...extra }, by);
    return { skuId, standardRowId: await price(standardListId, skuId, amount) };
  };
  return { taxClassId, standardListId, priced, price };
};

type Shop = Awaited<ReturnType<typeof newShop>>;

const fixed = (part: { skuId: string }, quantity = 1) => ({ skuId: part.skuId, quantity, pricing: "fixed" });
const share = (part: { skuId: string }, quantity = 1) => ({ skuId: part.skuId, quantity, pricing: "share" });

const setUp = (bundle: { skuId: string }, body: ManagerBody, by: Manager = manager) =>
  by.call("POST", `/pos/skus/${bundle.skuId}/bundle`, body);

const refused = (status: number, code: string) => ({ status, body: { data: null, error: { code } } });

beforeAll(async () => {
  test = await openTestApp();
  acme = await test.addTenant("Acme", "acme@example.com");
  manager = await signedIn(test, acme, "acme@example.com");
  cashier = await addStaff(manager, acme, "Cora", [acme.storeId]);
  shop = await newShop(manager, "shop");
});

afterAll(async () => {
  await test.close();
});

describe("setting up a bundle", () => {
  it("stores its components and whether it is all or nothing", async () => {
    const [fee, caddie, pack] = [await shop.priced(30000), await shop.priced(5000), await shop.priced(32000)];
    const body = { allOrNothing: true, components: [share(fee), fixed(caddie)] };
    expect(await setUp(pack, body)).toEqual({
      status: 201,
      body: { data: { skuId: pack.skuId, ...body }, error: null },
    });
  });

  it("is refused when its price is below the sum of its fixed amounts", async () => {
    const [fee, caddie, pack] = [await shop.priced(30000), await shop.priced(5000), await shop.priced(9999)];
    const answer = await setUp(pack, { components: [fixed(caddie, 2), share(fee)] });
    expect(answer).toMatchObject(refused(422, "BUNDLE_BELOW_FIXED_PARTS"));
  });

  it("is refused a second time, so a sold line keeps its components", async () => {
    const [fee, pack] = [await shop.priced(30000), await shop.priced(20000)];
    await setUp(pack, { components: [share(fee)] });
    expect(await setUp(pack, { components: [share(fee, 2)] })).toMatchObject(refused(409, "BUNDLE_EXISTS"));
  });

  it("is read back in order, unchanged by a second setup", async () => {
    const [fee, caddie, pack] = [await shop.priced(30000), await shop.priced(5000), await shop.priced(32000)];
    const body = { allOrNothing: true, components: [share(fee), fixed(caddie, 2)] };
    await setUp(pack, body);
    await setUp(pack, { components: [share(fee, 3)] });
    expect(await manager.call("GET", `/pos/skus/${pack.skuId}/bundle`)).toMatchObject({
      status: 200,
      body: { data: { skuId: pack.skuId, ...body }, error: null },
    });
  });

  it("is not found when the SKU is not a bundle", async () => {
    const tee = await shop.priced(1000);
    expect(await manager.call("GET", `/pos/skus/${tee.skuId}/bundle`)).toMatchObject(refused(404, "NOT_FOUND"));
  });

  it("is refused inside another bundle", async () => {
    const [fee, inner, outer] = [await shop.priced(100), await shop.priced(100), await shop.priced(100)];
    await setUp(inner, { components: [share(fee)] });
    expect(await setUp(outer, { components: [share(inner)] })).toMatchObject(refused(422, "BUNDLE_IN_BUNDLE"));
  });

  it("refuses a later price row that puts its price below its fixed parts, and keeps the old price", async () => {
    const [fee, caddie, pack] = [await shop.priced(30000), await shop.priced(5000), await shop.priced(32000)];
    await setUp(pack, { components: [fixed(caddie), share(fee)] });
    const rows = `/pos/price-lists/${shop.standardListId}/price-rows`;
    const later = { effectiveFrom: "2027-02-01" };
    const below = refused(409, "BUNDLE_BELOW_FIXED_PARTS");
    expect(await manager.call("POST", rows, { ...later, skuId: pack.skuId, price: 4999 })).toMatchObject(below);
    expect(await manager.call("POST", rows, { ...later, skuId: caddie.skuId, price: 32001 })).toMatchObject(below);
    const allowed = [
      await manager.call("POST", rows, { ...later, skuId: pack.skuId, price: 5000 }),
      await manager.call("POST", rows, { ...later, skuId: caddie.skuId, price: 5000 }),
    ];
    expect(allowed.map((answer) => answer.status)).toEqual([201, 201]);
  });

  it("refuses a SKU ID that is not a UUIDv7", async () => {
    const fee = await shop.priced(100);
    const notOurs = { skuId: "3f2b6c1e-9a4d-4f7b-8c2a-1d5e6f7a8b9c" };
    expect(await setUp(notOurs, { components: [share(fee)] })).toMatchObject(refused(400, "VALIDATION_ERROR"));
  });

  it("needs the catalogue permission", async () => {
    const till = await newTill();
    const [fee, pack] = [await shop.priced(100), await shop.priced(100)];
    const path = `/pos/skus/${pack.skuId}/bundle`;
    expect(await till.post(path, { components: [share(fee)] })).toMatchObject({ status: 401 });
  });
});

const newTill = async () => {
  tills += 1;
  const code = `FD${tills}`;
  const terminal = await pair(test, manager, acme.storeId, code);
  const headers = deviceHeaders(terminal, await sessionAt(test, terminal, cashier));
  return {
    headers,
    terminalId: terminal.id,
    number: (counterValue: number) => `${code}-${String(counterValue).padStart(5, "0")}`,
    get: (path: string) => send(test, "GET", path, undefined, headers),
    post: (path: string, body: Body) => send(test, "POST", path, body, headers),
  };
};

type Till = Awaited<ReturnType<typeof newTill>>;

const openOrder = async (till: Till, counterValue = 1) => {
  const id = test.deps.newId<"Order">();
  const answer = await till.post("/terminal/orders", { id, number: till.number(counterValue) });
  expect(answer).toMatchObject({ status: 201 });
  return id;
};

const ids = (count: number) => Array.from({ length: count }, () => test.deps.newId<"OrderLine">());

const saleOf = (pack: { skuId: string }, parts: number, quantity = 1) => ({
  id: test.deps.newId<"OrderBundle">(),
  skuId: pack.skuId,
  quantity,
  priceDataVersion: 3,
  lineIds: ids(parts),
});

const sell = (till: Till, orderId: string, sale: Body) => till.post(`/terminal/orders/${orderId}/bundles`, sale);

const newPackage = async (allOrNothing = false) => {
  const fee = await shop.priced(30000);
  const cart = await shop.priced(12000);
  const caddie = await shop.priced(5000);
  const pack = await shop.priced(40000);
  const components = [share(fee), fixed(caddie), share(cart)];
  expect(await setUp(pack, { allOrNothing, components })).toMatchObject({ status: 201 });
  return { fee, cart, caddie, pack };
};

describe("selling a bundle", () => {
  it("adds one line per component, each with its own snapshots and amount", async () => {
    const till = await newTill();
    const { fee, cart, caddie, pack } = await newPackage(true);
    const order = await openOrder(till);
    const sent = saleOf(pack, 3);
    const bundle = { id: sent.id, skuId: pack.skuId, allOrNothing: true };
    const line = (index: number, part: typeof fee, amounts: [number, number], priceRowId: string, pricing: string) => ({
      id: sent.lineIds[index],
      orderId: order,
      status: "active",
      voidReason: null,
      splitFromLineId: null,
      skuId: part.skuId,
      quantity: 1,
      modifiers: [],
      taxClassId: shop.taxClassId,
      standardPrice: amounts[0],
      unitPrice: amounts[1],
      priceRowId,
      priceDataVersion: 3,
      net: amounts[1],
      note: null,
      serviceTime: null,
      postedBy: cashier,
      postedAt: "2027-01-15T02:00:00.000Z",
      terminalId: till.terminalId,
      bundle: { ...bundle, pricing },
    });
    const lines = [
      line(0, fee, [30000, 25000], pack.standardRowId, "share"),
      line(1, caddie, [5000, 5000], caddie.standardRowId, "fixed"),
      line(2, cart, [12000, 10000], pack.standardRowId, "share"),
    ];
    const sold = { status: 201, body: { data: { ...bundle, total: 40000, lines }, error: null } };
    expect(await sell(till, order, sent)).toEqual(sold);
    expect(await till.get(`/terminal/orders/${order}`)).toMatchObject({
      body: { data: { total: 40000, version: 2, lines } },
    });

    await shop.price(await make("/pos/price-lists", { name: "Later", priority: 5 }, manager), pack.skuId, 36000);
    expect(await sell(till, order, sent)).toEqual(sold);
    expect(await till.get(`/terminal/orders/${order}`)).toMatchObject({ body: { data: { total: 40000, version: 2 } } });
  });

  it("multiplies each component by the quantity sold", async () => {
    const till = await newTill();
    const [ball, pack] = [await shop.priced(1000), await shop.priced(2501)];
    await setUp(pack, { components: [share(ball, 3)] });
    const order = await openOrder(till);
    expect(await sell(till, order, saleOf(pack, 1, 2))).toMatchObject({
      status: 201,
      body: { data: { total: 5002, lines: [{ quantity: 6, unitPrice: 833, net: 5002 }] } },
    });
  });

  it("needs one line ID for each component", async () => {
    const till = await newTill();
    const { pack } = await newPackage();
    const order = await openOrder(till);
    expect(await sell(till, order, saleOf(pack, 2))).toMatchObject(refused(422, "BUNDLE_LINE_IDS"));
  });

  it("writes no line when one line ID is taken", async () => {
    const till = await newTill();
    const { pack } = await newPackage();
    const order = await openOrder(till);
    const first = saleOf(pack, 3);
    await sell(till, order, first);
    const again = { ...saleOf(pack, 3), lineIds: [...ids(2), first.lineIds[0] ?? ""] };
    expect(await sell(till, order, again)).toMatchObject(refused(409, "ORDER_LINE_ID_TAKEN"));
    expect(await till.get(`/terminal/orders/${order}`)).toMatchObject({ body: { data: { total: 40000 } } });
  });

  it("refuses a bundle ID already used on another order", async () => {
    const till = await newTill();
    const { pack } = await newPackage();
    const [first, second] = [await openOrder(till), await openOrder(till, 2)];
    const sent = saleOf(pack, 3);
    await sell(till, first, sent);
    expect(await sell(till, second, sent)).toMatchObject(refused(409, "ORDER_BUNDLE_ID_TAKEN"));
  });

  it("refuses a SKU that is not a bundle", async () => {
    const till = await newTill();
    const tee = await shop.priced(1000);
    const order = await openOrder(till);
    expect(await sell(till, order, saleOf(tee, 1))).toMatchObject(refused(409, "NOT_A_BUNDLE"));
  });

  it("refuses a component that needs a customer when the order has none", async () => {
    const till = await newTill();
    const [green, pack] = [await shop.priced(1000, { customerRule: "person" }), await shop.priced(900)];
    await setUp(pack, { components: [share(green)] });
    const order = await openOrder(till);
    expect(await sell(till, order, saleOf(pack, 1))).toMatchObject(refused(422, "CUSTOMER_REQUIRED"));
  });
});

const command = (version: number) => ({ commandId: test.deps.newId<"Command">(), version });

const move = (till: Till, order: string, lineId: string | undefined, toOrderId: string) =>
  till.post(`/terminal/orders/${order}/lines/${lineId}/transfers`, { toOrderId, ...command(2) });

describe("changing a bundle's lines", () => {
  it("splits a component line's net and keeps its bundle", async () => {
    const till = await newTill();
    const [ball, pack] = [await shop.priced(1000), await shop.priced(2501)];
    await setUp(pack, { components: [share(ball, 3)] });
    const order = await openOrder(till);
    const sent = saleOf(pack, 1);
    await sell(till, order, sent);
    const part = { newLineId: test.deps.newId<"OrderLine">(), quantity: 1, ...command(2) };
    const bundle = { id: sent.id, skuId: pack.skuId };
    expect(await till.post(`/terminal/orders/${order}/lines/${sent.lineIds[0]}/splits`, part)).toMatchObject({
      body: {
        data: {
          total: 2501,
          lines: [
            { quantity: 2, unitPrice: 833, net: 1667, bundle },
            { quantity: 1, unitPrice: 833, net: 834, bundle },
          ],
        },
      },
    });
    expect(await sell(till, order, sent)).toMatchObject({ status: 201, body: { data: { total: 2501 } } });
  });

  it("answers a resent sale after its first line has moved", async () => {
    const till = await newTill();
    const { pack } = await newPackage();
    const [first, second] = [await openOrder(till), await openOrder(till, 2)];
    const sent = saleOf(pack, 3);
    await sell(till, first, sent);
    expect(await move(till, first, sent.lineIds[0], second)).toMatchObject({ status: 201 });
    expect(await sell(till, first, sent)).toMatchObject({ status: 201, body: { data: { total: 40000 } } });
  });

  it("refuses to move a line to an order without the customer its bundle needs", async () => {
    const till = await newTill();
    const [ball, pack] = [await shop.priced(1000), await shop.priced(900, { customerRule: "person" })];
    await setUp(pack, { components: [share(ball)] });
    const customerId = test.deps.newId<"Party">();
    const customer = { commandId: test.deps.newId<"Command">(), partyId: customerId, name: "Pat" };
    expect(await till.post("/terminal/customers", customer)).toMatchObject({ status: 201 });
    const order = test.deps.newId<"Order">();
    await till.post("/terminal/orders", { id: order, number: till.number(1), customerId });
    const other = await openOrder(till, 2);
    const sent = saleOf(pack, 1);
    await sell(till, order, sent);
    expect(await move(till, order, sent.lineIds[0], other)).toMatchObject(refused(422, "CUSTOMER_REQUIRED"));
  });

  it("puts a bundle sent to a void order on its linked order", async () => {
    const till = await newTill();
    const { pack } = await newPackage();
    const order = await openOrder(till);
    const voided = { status: "void", reason: "Guest left", ...command(1) };
    expect(await send(test, "PATCH", `/terminal/orders/${order}`, voided, till.headers)).toMatchObject({ status: 200 });
    const sent = saleOf(pack, 3);
    const sold = await sell(till, order, sent);
    expect(sold).toMatchObject({ status: 201, body: { data: { total: 40000 } } });
    const linkedId = SoldSchema.parse(sold.body).data.lines[0]?.orderId;
    expect(await till.get(`/terminal/orders/${linkedId}`)).toMatchObject({
      body: { data: { linkedOrderId: order, total: 40000 } },
    });
    expect(await sell(till, order, sent)).toEqual(sold);
  });
});

describe("another tenant's IDs", () => {
  type Theirs = Readonly<Record<"fee" | "pack" | "order", string>>;
  let theirs: Theirs;
  let till: Till;

  beforeAll(async () => {
    const other = await test.addTenant("Other", "other@example.com");
    const theirManager = await signedIn(test, other, "other@example.com");
    const theirShop = await newShop(theirManager, "theirs");
    const [fee, pack] = [await theirShop.priced(100), await theirShop.priced(100)];
    await setUp(pack, { components: [share(fee)] }, theirManager);
    const clerk = await addStaff(theirManager, other, "Theo", [other.storeId]);
    const terminal = await pair(test, theirManager, other.storeId, "T1");
    const headers = deviceHeaders(terminal, await sessionAt(test, terminal, clerk));
    const order = test.deps.newId<"Order">();
    await send(test, "POST", "/terminal/orders", { id: order, number: "T1-00001" }, headers);
    theirs = { fee: fee.skuId, pack: pack.skuId, order };
    till = await newTill();
  });

  it("are not found as a bundle's SKU or component at setup", async () => {
    const [fee, pack] = [await shop.priced(100), await shop.priced(100)];
    expect(await setUp({ skuId: theirs.fee }, { components: [share(fee)] })).toEqual(NOT_FOUND);
    expect(await setUp(pack, { components: [share({ skuId: theirs.fee })] })).toEqual(NOT_FOUND);
  });

  it("are not found when its bundle is read", async () => {
    expect(await manager.call("GET", `/pos/skus/${theirs.pack}/bundle`)).toMatchObject(refused(404, "NOT_FOUND"));
  });

  it("are not found as the order or the bundle of a sale", async () => {
    const { pack } = await newPackage();
    const order = await openOrder(till);
    expect(await sell(till, theirs.order, saleOf(pack, 3))).toEqual(NOT_FOUND);
    expect(await sell(till, order, saleOf({ skuId: theirs.pack }, 1))).toEqual(NOT_FOUND);
  });
});
