import { OrderSchema, PaymentSchema, TenderTypeSchema } from "@repo/contracts";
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

type Body = NonNullable<Parameters<typeof send>[3]>;

const CreatedSchema = z.object({ data: z.object({ id: z.uuid() }) });
const PaymentAnswerSchema = z.object({ data: PaymentSchema });
const OrderAnswerSchema = z.object({ data: OrderSchema });
const TenderListSchema = z.object({ data: z.array(TenderTypeSchema) });
const ListsSchema = z.object({ data: z.array(z.looseObject({ id: z.uuid(), standard: z.boolean() })) });

let test: TestApp;

beforeAll(async () => {
  test = await openTestApp();
});

afterAll(async () => {
  await test.close();
});

const make = async (manager: Manager, path: string, body: Body) => {
  const answer = await manager.call("POST", path, body);
  expect(answer).toMatchObject({ status: 201 });
  return CreatedSchema.parse(answer.body).data.id;
};

const CASH = { kind: "cash", opensDrawer: true, needsReference: false, givesChange: true, takesTips: true };
const CARD = { kind: "card", opensDrawer: false, needsReference: true, givesChange: false, takesTips: false };

// -----
// A tenant with one SKU priced 1000, a cash and a card tender, and a cashier.
// -----
const newBusiness = async (name: string) => {
  const email = `${name.toLowerCase()}@example.com`;
  const tenant: Tenant = await test.addTenant(name, email);
  const manager = await signedIn(test, tenant, email);
  const cashier = await addStaff(manager, tenant, "Cora", [tenant.storeId]);
  const categoryId = await make(manager, "/pos/categories", { name: "Goods" });
  const taxClassId = await make(manager, "/pos/tax-classes", { key: "vat", name: "VAT" });
  const productId = await make(manager, "/pos/products", { categoryId, name: "Ball" });
  const skuId = await make(manager, `/pos/products/${productId}/skus`, { code: "BALL", taxClassId });
  const lists = ListsSchema.parse((await manager.call("GET", "/pos/price-lists")).body).data;
  const listId = z.uuid().parse(lists.find((list) => list.standard)?.id);
  await make(manager, `/pos/price-lists/${listId}/price-rows`, { skuId, price: 1000, effectiveFrom: "2026-01-01" });
  const cash = await make(manager, "/pos/tender-types", { key: "cash", name: "Cash", ...CASH });
  const card = await make(manager, "/pos/tender-types", { key: "card", name: "Card", ...CARD });
  return { tenant, manager, cashier, skuId, cash, card };
};

type Business = Awaited<ReturnType<typeof newBusiness>>;

let acme: Business;
let tills = 0;

beforeAll(async () => {
  acme = await newBusiness("Acme");
});

const newTill = async (business: Business = acme, staffId: string = business.cashier) => {
  tills += 1;
  const code = `P${tills}`;
  const terminal = await pair(test, business.manager, business.tenant.storeId, code);
  const headers = deviceHeaders(terminal, await sessionAt(test, terminal, staffId));
  const post = (path: string, body: Body) => send(test, "POST", path, body, headers);
  const get = (path: string) => send(test, "GET", path, undefined, headers);
  const openShift = async (openingFloat: number = 0) => {
    const id = test.deps.newId<"Shift">();
    expect((await post("/terminal/shifts", { id, openingFloat })).status).toBe(201);
    return id;
  };
  let orders = 0;
  // -----
  // An order of `quantity` balls, so its total is 1000 × quantity.
  // -----
  const order = async (quantity: number = 1) => {
    orders += 1;
    const id = test.deps.newId<"Order">();
    await post("/terminal/orders", { id, number: `${code}-${String(orders).padStart(5, "0")}` });
    const line = { id: test.deps.newId<"OrderLine">(), skuId: business.skuId, quantity, priceDataVersion: 1 };
    expect((await post(`/terminal/orders/${id}/lines`, line)).status).toBe(201);
    return id;
  };
  const read = async (id: string) => OrderAnswerSchema.parse((await get(`/terminal/orders/${id}`)).body).data;
  const pay = (body: Body) => post("/terminal/payments", { id: test.deps.newId<"Payment">(), ...body });
  return { headers, post, get, openShift, order, read, pay };
};

const charge = (orderId: string, amount: number, version: number = 2) => ({
  orderId,
  kind: "charge",
  amount,
  version,
});

const saleOf = (tenderTypeId: string, amount: number, allocations: ReturnType<typeof charge>[]) => ({
  kind: "sale",
  tenderTypeId,
  amount,
  allocations,
});

const refused = (status: number, code: string) => ({ status, body: { data: null, error: { code } } });

describe("tender types", () => {
  it("are listed to the dashboard and the till as configured", async () => {
    const till = await newTill();
    const listed = TenderListSchema.parse((await till.get("/terminal/tender-types")).body).data;
    expect(listed).toEqual([
      { id: acme.card, key: "card", name: "Card", ...CARD },
      { id: acme.cash, key: "cash", name: "Cash", ...CASH },
    ]);
    expect((await acme.manager.call("GET", "/pos/tender-types")).body).toEqual({ data: listed, error: null });
  });
});

describe("a sale payment", () => {
  it("allocated to two orders marks both paid", async () => {
    const till = await newTill();
    const shiftId = await till.openShift();
    const [first, second] = [await till.order(1), await till.order(2)];
    const answer = await till.pay({
      ...saleOf(acme.cash, 3000, [charge(first, 1000), charge(second, 2000)]),
      tendered: 5000,
    });
    expect(answer.status).toBe(201);
    expect(PaymentAnswerSchema.parse(answer.body).data).toMatchObject({
      amount: 3000,
      tendered: 5000,
      change: 2000,
      shiftId,
      enteredBy: acme.cashier,
      occurredAt: "2027-01-15T02:00:00.000Z",
      orders: [
        { id: first, status: "paid", version: 3, total: 1000, paid: 1000 },
        { id: second, status: "paid", version: 3, total: 2000, paid: 2000 },
      ],
    });
    expect([(await till.read(first)).status, (await till.read(second)).status]).toEqual(["paid", "paid"]);
  });

  it("by cash and then card pays an order only at the second", async () => {
    const till = await newTill();
    await till.openShift();
    const order = await till.order(1);
    await till.pay(saleOf(acme.cash, 400, [charge(order, 400)]));
    expect(await till.read(order)).toMatchObject({ status: "open", version: 3 });
    const card = await till.pay({ ...saleOf(acme.card, 600, [charge(order, 600, 3)]), reference: "AUTH-1" });
    expect(card.status).toBe(201);
    expect(await till.read(order)).toMatchObject({ status: "paid", version: 4 });
  });

  it("is refused when its amount differs from its allocations, and writes nothing", async () => {
    const till = await newTill();
    await till.openShift();
    const order = await till.order(1);
    expect(await till.pay(saleOf(acme.cash, 900, [charge(order, 1000)]))).toMatchObject(
      refused(422, "PAYMENT_UNBALANCED"),
    );
    expect(await till.read(order)).toMatchObject({ status: "open", version: 2 });
  });

  it("never charges an order past its total, and a tip counts for nothing toward it", async () => {
    const till = await newTill();
    await till.openShift();
    const order = await till.order(1);
    expect(await till.pay(saleOf(acme.cash, 1001, [charge(order, 1001)]))).toMatchObject(
      refused(409, "CHARGE_OVER_TOTAL"),
    );
    const tipped = [charge(order, 999), { ...charge(order, 500), kind: "tip" }];
    expect(PaymentAnswerSchema.parse((await till.pay(saleOf(acme.cash, 1499, tipped))).body).data.orders).toEqual([
      { id: order, status: "open", version: 3, total: 1000, paid: 999 },
    ]);
    expect(await till.pay(saleOf(acme.cash, 2, [charge(order, 2, 3)]))).toMatchObject(
      refused(409, "CHARGE_OVER_TOTAL"),
    );
  });

  it("is refused on a stale order version and on a paid order", async () => {
    const till = await newTill();
    await till.openShift();
    const order = await till.order(1);
    expect(await till.pay(saleOf(acme.cash, 1000, [charge(order, 1000, 1)]))).toMatchObject(
      refused(409, "ORDER_VERSION_STALE"),
    );
    await till.pay(saleOf(acme.cash, 1000, [charge(order, 1000)]));
    const tip = [{ ...charge(order, 100, 3), kind: "tip" }];
    expect(await till.pay(saleOf(acme.cash, 100, tip))).toMatchObject(refused(409, "ORDER_CLOSED"));
  });

  it("is refused without the reference its tender needs, or with change it cannot give", async () => {
    const till = await newTill();
    await till.openShift();
    const order = await till.order(1);
    const card = saleOf(acme.card, 1000, [charge(order, 1000)]);
    expect(await till.pay(card)).toMatchObject(refused(422, "REFERENCE_REQUIRED"));
    expect(await till.pay({ ...card, reference: "A", tendered: 1500 })).toMatchObject(refused(422, "NO_CHANGE_GIVEN"));
    expect(await till.pay({ ...saleOf(acme.cash, 1000, [charge(order, 1000)]), tendered: 500 })).toMatchObject(
      refused(422, "TENDERED_SHORT"),
    );
  });

  it("answers a resend with the payment as it was made", async () => {
    const till = await newTill();
    const other = await newTill();
    await till.openShift();
    await other.openShift();
    const order = await till.order(1);
    const sent = { id: test.deps.newId<"Payment">(), ...saleOf(acme.cash, 400, [charge(order, 400)]) };
    const first = await till.post("/terminal/payments", sent);
    expect(await till.post("/terminal/payments", sent)).toEqual(first);
    expect(await till.read(order)).toMatchObject({ version: 3 });
    expect(await other.post("/terminal/payments", sent)).toMatchObject(refused(409, "PAYMENT_ID_TAKEN"));
  });

  it("needs an open shift on the terminal, and records who took it in another's shift", async () => {
    const till = await newTill();
    const order = await till.order(1);
    const sale = saleOf(acme.cash, 1000, [charge(order, 1000)]);
    expect(await till.pay(sale)).toMatchObject(refused(409, "NO_OPEN_SHIFT"));
    const relief = await addStaff(acme.manager, acme.tenant, "Rey", [acme.tenant.storeId]);
    const second = await newTill(acme, relief);
    await second.openShift();
    expect(await till.pay(sale)).toMatchObject(refused(409, "NO_OPEN_SHIFT"));
    expect(PaymentAnswerSchema.parse((await second.pay(sale)).body).data.enteredBy).toBe(relief);
  });
});

const paidIn = (tenderTypeId: string, amount: number) => ({
  kind: "paid_in",
  tenderTypeId,
  amount,
  reason: "Float top up",
  payeeCategory: "owner",
});

const payout = (tenderTypeId: string, amount: number) => ({
  kind: "payout",
  tenderTypeId,
  amount,
  reason: "Ice delivery",
  payeeCategory: "supplier",
});

describe("paid in and payout", () => {
  it("record a signed amount with a reason and a payee category", async () => {
    const till = await newTill();
    await till.openShift();
    const answer = await till.pay(payout(acme.cash, -250));
    expect(answer.status).toBe(201);
    expect(PaymentAnswerSchema.parse(answer.body).data).toMatchObject({
      kind: "payout",
      amount: -250,
      reason: "Ice delivery",
      payeeCategory: "supplier",
      allocations: [],
      orders: [],
    });
  });

  it("need a reason and a payee category, take no allocations, and move cash one way", async () => {
    const till = await newTill();
    await till.openShift();
    const order = await till.order(1);
    const good = paidIn(acme.cash, 500);
    const bad = [
      { ...good, reason: " " },
      { ...good, payeeCategory: "" },
      { ...good, allocations: [charge(order, 500)] },
      { ...good, amount: -500 },
      { ...payout(acme.cash, 500) },
    ];
    for (const body of bad) expect(await till.pay(body)).toMatchObject(refused(400, "VALIDATION_ERROR"));
    expect(await till.pay(paidIn(acme.card, 500))).toMatchObject(refused(422, "NOT_A_CASH_TENDER"));
  });
});

describe("closing a shift with payments", () => {
  it("expects the float, plus cash sales and paid in, minus payouts", async () => {
    const till = await newTill();
    const shiftId = await till.openShift(10000);
    const order = await till.order(2);
    const tipped = [charge(order, 1500), { ...charge(order, 200), kind: "tip" }];
    await till.pay({ ...saleOf(acme.cash, 1700, tipped), tendered: 2000 });
    await till.pay({ ...saleOf(acme.card, 500, [charge(order, 500, 3)]), reference: "A" });
    await till.pay(paidIn(acme.cash, 300));
    await till.pay(payout(acme.cash, -100));
    const closing = {
      status: "closed",
      commandId: test.deps.newId<"Command">(),
      countedCash: 11900,
      reason: "Even",
    };
    expect(await send(test, "PATCH", `/terminal/shifts/${shiftId}`, closing, till.headers)).toMatchObject({
      status: 200,
      body: { data: { expectedCash: 11900, variance: 0 } },
    });
  });
});

describe("another tenant's records", () => {
  let other: Business;
  let theirOrder: string;
  let theirPaymentId: string;

  beforeAll(async () => {
    other = await newBusiness("Other");
    const theirTill = await newTill(other);
    await theirTill.openShift();
    theirOrder = await theirTill.order(1);
    theirPaymentId = test.deps.newId<"Payment">();
    const sale = saleOf(other.cash, 400, [charge(theirOrder, 400)]);
    const answer = await theirTill.post("/terminal/payments", { id: theirPaymentId, ...sale });
    PaymentAnswerSchema.parse(answer.body);
  });

  it("are not found by a payment that names their order or their tender type", async () => {
    const till = await newTill();
    await till.openShift();
    const order = await till.order(1);
    expect(await till.pay(saleOf(acme.cash, 600, [charge(theirOrder, 600, 3)]))).toEqual(NOT_FOUND);
    expect(await till.pay(saleOf(other.cash, 600, [charge(order, 600)]))).toEqual(NOT_FOUND);
    expect(await till.pay(paidIn(other.cash, 100))).toEqual(NOT_FOUND);
  });

  it("are left alone by a payment that reuses their ID", async () => {
    const till = await newTill();
    await till.openShift();
    const order = await till.order(1);
    const sale = saleOf(acme.cash, 1000, [charge(order, 1000)]);
    const answer = await till.post("/terminal/payments", { id: theirPaymentId, ...sale });
    expect(PaymentAnswerSchema.parse(answer.body).data.amount).toBe(1000);
  });

  it("are never listed among tender types", async () => {
    const till = await newTill();
    const mine = TenderListSchema.parse((await till.get("/terminal/tender-types")).body).data;
    expect(mine.map((tender) => tender.id)).toEqual([acme.card, acme.cash]);
  });
});
