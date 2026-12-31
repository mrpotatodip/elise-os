import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { openTestApp, type TestApp } from "./harness.ts";
import { make, newBusiness, newTill, type Business } from "./sync-harness.ts";
import { addStore, NOT_FOUND } from "./terminal-harness.ts";

let test: TestApp;

const DATE = "2027-01-15";
const YESTERDAY = "2027-01-14T02:00:00.000Z";
const CARD = { kind: "card", opensDrawer: false, needsReference: false, givesChange: false, takesTips: true };

const summary = (business: Business, date: string = DATE, storeId: string = business.tenant.storeId) =>
  business.manager.call("GET", `/pos/stores/${storeId}/daily-summary?date=${date}`);

type Till = Awaited<ReturnType<typeof newTill>>;

async function sendAll(till: Till, commands: Parameters<typeof till.sync>) {
  expect(await till.sync(...commands)).toMatchObject(commands.map(() => ({ outcome: "sent" })));
}

const move = (till: Till, business: Business, shiftId: string, kind: string, amount: number) =>
  till.command("payment.record", {
    shiftId,
    body: { id: till.id(), kind, tenderTypeId: business.cash, amount, reason: "Change", payeeCategory: "bank" },
  });

const addTea = async (business: Business) => {
  const { manager, taxClassId, listId } = business;
  const categoryId = await make(manager, "/pos/categories", { name: "Food" });
  const productId = await make(manager, "/pos/products", { categoryId, name: "Tea" });
  const skuId = await make(manager, `/pos/products/${productId}/skus`, { code: "TEA", taxClassId });
  const priceRowId = await make(manager, `/pos/price-lists/${listId}/price-rows`, {
    skuId,
    price: 300,
    effectiveFrom: "2026-01-01",
  });
  return { categoryId, productId, line: { skuId, priceRowId, standardPrice: 300, unitPrice: 300 } };
};

const goodsOf = async (business: Business) => {
  const rows = await test.query(sql`
    select id from pos_categories where tenant_id = ${business.tenant.tenantId} and name = 'Goods'`);
  return String(rows[0]?.["id"]);
};

beforeAll(async () => {
  test = await openTestApp();
});

afterAll(async () => {
  await test.close();
});

describe("the money of a business date", () => {
  it("shows sales, tips, paid in and payouts apart, by tender type", async () => {
    const acme = await newBusiness(test, "Money");
    const cardId = await make(acme.manager, "/pos/tender-types", { key: "card", name: "Card", ...CARD });
    const till = await newTill(test, acme);
    const [shiftId, first, second] = [till.id(), till.id(), till.id()];
    const tipped = [
      { orderId: first, kind: "charge", amount: 1000, version: 2 },
      { orderId: first, kind: "tip", amount: 150, version: 2 },
    ];
    await sendAll(till, [
      till.openShift(shiftId),
      till.openOrder(first),
      till.line(first),
      till.sale(shiftId, first, 1150, { tenderTypeId: cardId, allocations: tipped }),
      till.openOrder(second),
      till.line(second),
      till.sale(shiftId, second, 1000),
      move(till, acme, shiftId, "paid_in", 200),
      move(till, acme, shiftId, "payout", -300),
    ]);

    expect(await summary(acme)).toMatchObject({
      status: 200,
      body: {
        data: {
          date: DATE,
          money: [
            { tenderTypeId: cardId, tenderName: "Card", sales: 1000, tips: 150, paidIn: 0, payouts: 0 },
            { tenderTypeId: acme.cash, tenderName: "Cash", sales: 1000, tips: 0, paidIn: 200, payouts: 300 },
          ],
        },
        error: null,
      },
    });
  });

  it("counts money a sale could not allocate with the sales", async () => {
    const acme = await newBusiness(test, "Deposit");
    const till = await newTill(test, acme);
    const [shiftId, orderId] = [till.id(), till.id()];
    await sendAll(till, [
      till.openShift(shiftId),
      till.openOrder(orderId),
      till.line(orderId),
      till.sale(shiftId, orderId, 1000),
      till.sale(shiftId, orderId, 400),
    ]);

    expect(await summary(acme)).toMatchObject({ body: { data: { money: [{ sales: 1400, tips: 0 }] } } });
  });
});

describe("what was sold on a business date", () => {
  it("is by category, paid apart from open, without voided lines or void orders", async () => {
    const acme = await newBusiness(test, "Sold");
    const tea = await addTea(acme);
    const till = await newTill(test, acme);
    const [shiftId, paid, open, voided, wrong] = [till.id(), till.id(), till.id(), till.id(), till.id()];
    await sendAll(till, [
      till.openShift(shiftId),
      till.openOrder(paid),
      till.line(paid, { quantity: 2 }),
      till.sale(shiftId, paid, 2000),
      till.openOrder(open),
      till.line(open),
      till.line(open, { id: wrong, ...tea.line }),
      till.line(open, { ...tea.line, quantity: 2 }),
      till.command("order.void_line", { orderId: open, lineId: wrong, body: { version: 4, reason: "Wrong" } }),
      till.openOrder(voided),
      till.line(voided, { quantity: 5 }),
      till.command("order.void", { orderId: voided, body: { version: 2, reason: "Wrong" } }),
    ]);

    expect((await summary(acme)).body).toMatchObject({
      data: {
        sold: [
          {
            categoryId: tea.categoryId,
            categoryName: "Food",
            paid: { quantity: 0, net: 0 },
            open: { quantity: 2, net: 600 },
          },
          { categoryName: "Goods", paid: { quantity: 2, net: 2000 }, open: { quantity: 1, net: 1000 } },
        ],
      },
    });
  });

  it("groups a line by its product's current category", async () => {
    const acme = await newBusiness(test, "Moved");
    const tea = await addTea(acme);
    const till = await newTill(test, acme);
    const orderId = till.id();
    await sendAll(till, [till.openOrder(orderId), till.line(orderId, tea.line)]);
    const categoryId = await goodsOf(acme);
    const patched = await acme.manager.call("PATCH", `/pos/products/${tea.productId}`, { categoryId });
    expect(patched).toMatchObject({ status: 200 });

    expect((await summary(acme)).body).toMatchObject({
      data: { sold: [{ categoryName: "Goods", open: { quantity: 1, net: 300 } }] },
    });
  });

  it("counts a split share on its original line's date", async () => {
    const acme = await newBusiness(test, "Split");
    const till = await newTill(test, acme);
    const [shiftId, first, second, lineId, shareId] = [till.id(), till.id(), till.id(), till.id(), till.id()];
    await sendAll(till, [
      till.openShift(shiftId),
      till.openOrder(first, { at: YESTERDAY }),
      till.line(first, { id: lineId, quantity: 2 }, { at: YESTERDAY }),
      till.openOrder(second),
      till.command("order.split_line", {
        orderId: first,
        lineId,
        body: { version: 2, newLineId: shareId, quantity: 1 },
      }),
      till.command("order.move_line", { orderId: first, lineId: shareId, body: { version: 3, toOrderId: second } }),
      till.sale(shiftId, second, 1000, {
        allocations: [{ orderId: second, kind: "charge", amount: 1000, version: 2 }],
      }),
    ]);

    expect((await summary(acme, "2027-01-14")).body).toMatchObject({
      data: { sold: [{ paid: { quantity: 1, net: 1000 }, open: { quantity: 1, net: 1000 } }], money: [] },
    });
    expect((await summary(acme)).body).toMatchObject({ data: { sold: [], money: [{ sales: 1000 }] } });
  });
});

describe("the business date", () => {
  // -----
  // 03:59 in Manila is before the store's 04:00 cut-off, so it is the day
  // before; 04:00 is the day itself.
  // -----
  it("follows the store's timezone and day cut-off, by the time each entry occurred", async () => {
    const acme = await newBusiness(test, "Cutoff");
    const till = await newTill(test, acme);
    const [shiftId, early, late] = [till.id(), till.id(), till.id()];
    const before = { at: "2027-01-13T19:59:00.000Z" };
    const after = { at: "2027-01-13T20:00:00.000Z" };
    await sendAll(till, [
      till.openShift(shiftId, before),
      till.openOrder(early, before),
      till.line(early, {}, before),
      till.sale(shiftId, early, 1000, {}, before),
      till.openOrder(late, after),
      till.line(late, { quantity: 2 }, after),
      till.sale(shiftId, late, 2000, {}, after),
    ]);

    expect((await summary(acme, "2027-01-13")).body).toMatchObject({
      data: { money: [{ sales: 1000 }], sold: [{ paid: { quantity: 1, net: 1000 } }] },
    });
    expect((await summary(acme, "2027-01-14")).body).toMatchObject({
      data: { money: [{ sales: 2000 }], sold: [{ paid: { quantity: 2, net: 2000 } }] },
    });
  });
});

describe("who reads a daily summary", () => {
  let acme: Business;
  let globex: Business;

  beforeAll(async () => {
    acme = await newBusiness(test, "Acme");
    globex = await newBusiness(test, "Globex");
    const till = await newTill(test, acme);
    const [shiftId, orderId] = [till.id(), till.id()];
    await sendAll(till, [
      till.openShift(shiftId),
      till.openOrder(orderId),
      till.line(orderId),
      till.sale(shiftId, orderId, 1000),
    ]);
  });

  it("shows only the store asked for", async () => {
    const annex = await addStore(test, acme.tenant);
    expect((await summary(acme, DATE, annex)).body).toEqual({
      data: { date: DATE, money: [], sold: [] },
      error: null,
    });
  });

  it("finds no store of another tenant", async () => {
    expect(await summary(globex, DATE, acme.tenant.storeId)).toEqual(NOT_FOUND);
  });

  it("finds no store outside the staff member's stores", async () => {
    const annex = await addStore(test, acme.tenant);
    await test.query(sql`
      update party_staff set store_ids = array[${annex}]::uuid[] where party_id = ${acme.tenant.managerId}`);
    const answer = await summary(acme);
    await test.query(sql`update party_staff set store_ids = null where party_id = ${acme.tenant.managerId}`);
    expect(answer).toEqual(NOT_FOUND);
  });

  it("is refused to a role without report.view", async () => {
    await test.query(sql`
      update access_roles set permissions = array_remove(permissions, 'report.view')
      where tenant_id = ${acme.tenant.tenantId}`);
    expect(await summary(acme)).toMatchObject({
      status: 403,
      body: { data: null, error: { code: "FORBIDDEN" } },
    });
  });
});
