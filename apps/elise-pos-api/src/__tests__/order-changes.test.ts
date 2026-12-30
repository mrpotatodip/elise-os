import { OrderLineSchema, OrderSchema } from "@repo/contracts";
import { sql } from "drizzle-orm";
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

type Body = Parameters<typeof send>[3];
type ManagerBody = Parameters<Manager["call"]>[2];

const CreatedSchema = z.object({ data: z.object({ id: z.uuid() }) });
const ListsAnswerSchema = z.object({ data: z.array(z.looseObject({ id: z.uuid(), standard: z.boolean() })) });
const OrderAnswerSchema = z.object({ data: OrderSchema });
const LineAnswerSchema = z.object({ data: OrderLineSchema });

let test: TestApp;
let acme: Tenant;
let manager: Manager;
let cashier: string;
let tills = 0;
let tee: string;

beforeAll(async () => {
  test = await openTestApp();
  acme = await test.addTenant("Acme", "acme@example.com");
  manager = await signedIn(test, acme, "acme@example.com");
  cashier = await addStaff(manager, acme, "Cora", [acme.storeId]);
  tee = await pricedSku(manager, "shop", 1000);
});

afterAll(async () => {
  await test.close();
});

const make = async (path: string, body: ManagerBody, by: Manager) => {
  const answer = await by.call("POST", path, body);
  expect(answer).toMatchObject({ status: 201 });
  return CreatedSchema.parse(answer.body).data.id;
};

const pricedSku = async (by: Manager, label: string, price: number, extra: Record<string, string> = {}) => {
  const categoryId = await make("/pos/categories", { name: `${label} category` }, by);
  const taxClassId = await make("/pos/tax-classes", { key: label, name: `${label} tax` }, by);
  const productId = await make("/pos/products", { categoryId, name: `${label} product` }, by);
  const skuId = await make(`/pos/products/${productId}/skus`, { code: label, taxClassId, ...extra }, by);
  const { data } = ListsAnswerSchema.parse((await by.call("GET", "/pos/price-lists")).body);
  const listId = z.uuid().parse(data.find((list) => list.standard)?.id);
  await make(`/pos/price-lists/${listId}/price-rows`, { skuId, price, effectiveFrom: "2026-01-01" }, by);
  return skuId;
};

const newTill = async () => {
  tills += 1;
  const code = `FD${tills}`;
  const terminal = await pair(test, manager, acme.storeId, code);
  const headers = deviceHeaders(terminal, await sessionAt(test, terminal, cashier));
  let orders = 0;
  const post = (path: string, body: Body) => send(test, "POST", path, body, headers);
  return {
    code,
    post,
    get: (path: string) => send(test, "GET", path, undefined, headers),
    patch: (path: string, body: Body) => send(test, "PATCH", path, body, headers),
    open: async (extra: Record<string, string> = {}) => {
      orders += 1;
      const id = test.deps.newId<"Order">();
      const number = `${code}-${String(orders).padStart(5, "0")}`;
      expect(await post("/terminal/orders", { id, number, ...extra })).toMatchObject({ status: 201 });
      return id;
    },
  };
};

type Till = Awaited<ReturnType<typeof newTill>>;

const lineOf = (skuId: string, quantity = 1) => ({
  id: test.deps.newId<"OrderLine">(),
  skuId,
  quantity,
  priceDataVersion: 3,
});

const addLine = async (till: Till, order: string, quantity = 1, skuId = tee) => {
  const answer = await till.post(`/terminal/orders/${order}/lines`, lineOf(skuId, quantity));
  expect(answer).toMatchObject({ status: 201 });
  return LineAnswerSchema.parse(answer.body).data;
};

const orderOf = async (till: Till, order: string) =>
  OrderAnswerSchema.parse((await till.get(`/terminal/orders/${order}`)).body).data;

const command = (version: number) => ({ commandId: test.deps.newId<"Command">(), version });
const refused = (status: number, code: string) => ({ status, body: { data: null, error: { code } } });

const voidLine = (till: Till, order: string, line: string, version: number, reason = "Wrong item") =>
  till.patch(`/terminal/orders/${order}/lines/${line}`, { status: "void", reason, ...command(version) });

const split = (till: Till, order: string, line: string, version: number, part: Record<string, number>) => {
  const newLineId = test.deps.newId<"OrderLine">();
  return till.post(`/terminal/orders/${order}/lines/${line}/splits`, { newLineId, ...part, ...command(version) });
};

const shares = async (till: Till, order: string) =>
  (await orderOf(till, order)).lines.map(({ quantity, net, unitPrice, standardPrice, priceRowId }) => ({
    quantity,
    net,
    unitPrice,
    standardPrice,
    priceRowId,
  }));

describe("splitting a line", () => {
  it.each([
    [{ quantity: 1 }, [2, 2000], [1, 1000]],
    [{ amount: 1001 }, [3, 1999], [0, 1001]],
  ])("by %j gives shares that sum to the original, with its prices", async (part, kept, taken) => {
    const till = await newTill();
    const order = await till.open();
    const line = await addLine(till, order, 3);
    expect(await split(till, order, line.id, 2, part)).toMatchObject({
      status: 201,
      body: { data: { version: 3, total: 3000, lines: [{ id: line.id }, { splitFromLineId: line.id }] } },
    });
    const { unitPrice, standardPrice, priceRowId } = line;
    const prices = { unitPrice, standardPrice, priceRowId };
    expect(await shares(till, order)).toEqual([kept, taken].map(([quantity, net]) => ({ quantity, net, ...prices })));
  });

  it.each([{ quantity: 3 }, { amount: 3000 }])("by %j, the whole line, is refused", async (part) => {
    const till = await newTill();
    const order = await till.open();
    const line = await addLine(till, order, 3);
    expect(await split(till, order, line.id, 2, part)).toMatchObject(refused(422, "SPLIT_TOO_LARGE"));
  });

  it("refuses a new line ID already used", async () => {
    const till = await newTill();
    const order = await till.open();
    const line = await addLine(till, order, 3);
    const body = { newLineId: line.id, quantity: 1, ...command(2) };
    expect(await till.post(`/terminal/orders/${order}/lines/${line.id}/splits`, body)).toMatchObject(
      refused(409, "ORDER_LINE_ID_TAKEN"),
    );
  });

  it("copies the line's modifier choices to the new share", async () => {
    const till = await newTill();
    const order = await till.open();
    const dish = await pricedSku(manager, "dish", 2000);
    const rice = await pricedSku(manager, "rice", 500);
    await test.query(sql`update pos_skus set sold_alone = false where id = ${rice}`);
    const groupId = await make("/pos/modifier-groups", { name: "Extras", choices: [{ skuId: rice }] }, manager);
    const [{ product_id: productId } = {}] = await test.query(sql`select product_id from pos_skus where id = ${dish}`);
    await manager.call("PUT", `/pos/products/${String(productId)}/modifier-groups/${groupId}`, {});
    const [{ id: choiceId } = {}] = await test.query(
      sql`select id from pos_modifier_choices where modifier_group_id = ${groupId}`,
    );
    const sent = { ...lineOf(dish, 2), modifiers: [{ choiceId: String(choiceId) }] };
    await till.post(`/terminal/orders/${order}/lines`, sent);
    await split(till, order, sent.id, 2, { quantity: 1 });
    const { lines } = await orderOf(till, order);
    expect(lines.map((line) => [line.net, line.modifiers.map((modifier) => modifier.unitPrice)])).toEqual([
      [2500, [500]],
      [2500, [500]],
    ]);
  });
});

const move = (till: Till, order: string, line: string, toOrderId: string, version: number) =>
  till.post(`/terminal/orders/${order}/lines/${line}/transfers`, { toOrderId, ...command(version) });

describe("moving a line", () => {
  it("takes it to another open order with what it was sold at", async () => {
    const till = await newTill();
    const [from, to] = [await till.open(), await till.open()];
    const line = await addLine(till, from, 2);
    const answer = await move(till, from, line.id, to, 2);
    expect(answer).toMatchObject({
      status: 201,
      body: { data: { from: { version: 3, total: 0, lines: [] }, to: { version: 2, total: 2000 } } },
    });
    expect((await orderOf(till, to)).lines).toEqual([{ ...line, orderId: to }]);
  });

  it("still answers a resend of the add that made it", async () => {
    const till = await newTill();
    const [from, to] = [await till.open(), await till.open()];
    const sent = lineOf(tee);
    await till.post(`/terminal/orders/${from}/lines`, sent);
    await move(till, from, sent.id, to, 2);
    expect(await till.post(`/terminal/orders/${from}/lines`, sent)).toMatchObject({
      status: 201,
      body: { data: { id: sent.id, orderId: to } },
    });
    expect((await orderOf(till, from)).lines).toEqual([]);
  });

  it("refuses the order the line is already on", async () => {
    const till = await newTill();
    const order = await till.open();
    const line = await addLine(till, order);
    expect(await move(till, order, line.id, order, 2)).toMatchObject(refused(422, "SAME_ORDER"));
  });

  it.each(["paid", "void"])("refuses a %s target order", async (status) => {
    const till = await newTill();
    const [from, to] = [await till.open(), await till.open()];
    const line = await addLine(till, from);
    await test.query(sql`update pos_orders set status = ${status} where id = ${to}`);
    expect(await move(till, from, line.id, to, 2)).toMatchObject(refused(409, "ORDER_CLOSED"));
  });

  it("refuses a target with no customer when the SKU needs one", async () => {
    const till = await newTill();
    const fee = await pricedSku(manager, "member-fee", 500, { customerRule: "person" });
    const customerId = await make("/parties", { kind: "person", name: "Regular", customer: true }, manager);
    const [from, to] = [await till.open({ customerId }), await till.open()];
    const line = await addLine(till, from, 1, fee);
    expect(await move(till, from, line.id, to, 2)).toMatchObject(refused(422, "CUSTOMER_REQUIRED"));
  });
});

const voidOrder = (till: Till, order: string, version: number) =>
  till.patch(`/terminal/orders/${order}`, { status: "void", reason: "Guest left", ...command(version) });

describe("voiding an order", () => {
  it("needs a reason, and keeps it", async () => {
    const till = await newTill();
    const order = await till.open();
    const bare = await till.patch(`/terminal/orders/${order}`, { status: "void", ...command(1) });
    expect(bare).toMatchObject({ status: 400 });
    await voidOrder(till, order, 1);
    expect(await test.query(sql`select void_reason from pos_orders where id = ${order}`)).toEqual([
      { void_reason: "Guest left" },
    ]);
  });

  it("makes it void, and then it never changes", async () => {
    const till = await newTill();
    const order = await till.open();
    const line = await addLine(till, order);
    expect(await voidOrder(till, order, 2)).toMatchObject({
      status: 200,
      body: { data: { status: "void", version: 3 } },
    });
    expect(await voidOrder(till, order, 3)).toMatchObject(refused(409, "ORDER_CLOSED"));
    expect(await voidLine(till, order, line.id, 3)).toMatchObject(refused(409, "ORDER_CLOSED"));
  });
});

describe("a state change from an old version of the order", () => {
  it.each([
    ["void a line", (till: Till, order: string, line: string) => voidLine(till, order, line, 1)],
    ["split a line", (till: Till, order: string, line: string) => split(till, order, line, 1, { quantity: 1 })],
    ["move a line", async (till: Till, order: string, line: string) => move(till, order, line, await till.open(), 1)],
    ["void the order", (till: Till, order: string) => voidOrder(till, order, 1)],
  ])("cannot %s", async (_change, attempt) => {
    const till = await newTill();
    const order = await till.open();
    const line = await addLine(till, order, 2);
    expect(await attempt(till, order, line.id)).toMatchObject(refused(409, "ORDER_VERSION_STALE"));
    expect(await orderOf(till, order)).toMatchObject({ version: 2, total: 2000, status: "open" });
  });
});

// -----
// The payment and its allocation are made directly, so these cases hold
// whatever the payment routes allow.
// -----
const allocate = async (order: string) => {
  const paymentId = test.deps.newId<"Payment">();
  const shiftId = test.deps.newId<"Shift">();
  const tenderId = test.deps.newId<"TenderType">();
  await test.query(sql`
    insert into pos_tender_types
      (tenant_id, id, key, name, kind, opens_drawer, needs_reference, gives_change, takes_tips)
    values (${acme.tenantId}, ${tenderId}, ${tenderId}, 'Direct', 'custom', false, false, false, false)`);
  await test.query(sql`
    insert into pos_shifts (tenant_id, id, store_id, terminal_id, opened_by, opening_float, opened_at)
    select tenant_id, ${shiftId}, store_id, terminal_id, opened_by, 0, opened_at from pos_orders where id = ${order}`);
  await test.query(sql`
    insert into pos_payments
      (tenant_id, id, store_id, terminal_id, shift_id, kind, tender_type_id, amount, tendered, change,
       entered_by, occurred_at)
    select tenant_id, ${paymentId}, store_id, terminal_id, ${shiftId}, 'sale', ${tenderId}, 1, 1, 0,
      opened_by, opened_at from pos_orders where id = ${order}`);
  await test.query(sql`
    insert into pos_allocations (tenant_id, payment_id, order_id, kind, amount)
    values (${acme.tenantId}, ${paymentId}, ${order}, 'charge', 1)`);
};

describe("an order with an allocation", () => {
  it.each([
    ["be voided", (till: Till, order: string) => voidOrder(till, order, 2)],
    ["have a line voided", (till: Till, order: string, line: string) => voidLine(till, order, line, 2)],
    ["have a line split", (till: Till, order: string, line: string) => split(till, order, line, 2, { quantity: 1 })],
    [
      "have a line moved",
      async (till: Till, order: string, line: string) => move(till, order, line, await till.open(), 2),
    ],
  ])("cannot %s", async (_change, attempt) => {
    const till = await newTill();
    const order = await till.open();
    const line = await addLine(till, order, 2);
    await allocate(order);
    expect(await attempt(till, order, line.id)).toMatchObject(refused(409, "ORDER_HAS_ALLOCATIONS"));
    expect(await orderOf(till, order)).toMatchObject({ version: 2, status: "open", lines: [line] });
  });

  it("still takes new lines, and a line moved onto it", async () => {
    const till = await newTill();
    const [partPaid, other] = [await till.open(), await till.open()];
    const moved = await addLine(till, other);
    await allocate(partPaid);
    await addLine(till, partPaid);
    expect((await move(till, other, moved.id, partPaid, 2)).status).toBe(201);
    expect(await orderOf(till, partPaid)).toMatchObject({ total: 2000 });
  });
});

const close = (order: string, status: string) =>
  test.query(sql`update pos_orders set status = ${status} where id = ${order}`);

describe("a line added to a paid or void order", () => {
  it.each(["paid", "void"])("lands on a new linked order when the order is %s", async (status) => {
    const till = await newTill();
    const customerId = await make("/parties", { kind: "person", name: "Regular", customer: true }, manager);
    const closed = await till.open({ customerId });
    const before = await orderOf(till, closed);
    await close(closed, status);
    const sent = lineOf(tee);
    const answer = await till.post(`/terminal/orders/${closed}/lines`, sent);
    expect(answer).toMatchObject({ status: 201, body: { data: { id: sent.id, net: 1000 } } });
    const { orderId } = LineAnswerSchema.parse(answer.body).data;
    expect(orderId).not.toBe(closed);
    expect(await orderOf(till, orderId)).toMatchObject({
      number: `${before.number}-L1`,
      status: "open",
      linkedOrderId: closed,
      customerId,
      channelId: before.channelId,
      total: 1000,
    });
    expect(await orderOf(till, closed)).toMatchObject({ version: before.version, lines: [] });
    expect(await till.post(`/terminal/orders/${closed}/lines`, sent)).toEqual(answer);
  });

  it("shares the open linked order, and starts another once that one closes", async () => {
    const till = await newTill();
    const closed = await till.open();
    await close(closed, "paid");
    const first = await addLine(till, closed);
    expect((await addLine(till, closed)).orderId).toBe(first.orderId);
    await close(first.orderId, "paid");
    const next = await addLine(till, closed);
    expect(await orderOf(till, next.orderId)).toMatchObject({ linkedOrderId: closed, total: 1000 });
    expect((await orderOf(till, next.orderId)).number).toMatch(/-L2$/u);
  });

  it("makes no order when the line is refused", async () => {
    const till = await newTill();
    const closed = await till.open();
    await close(closed, "paid");
    const fee = await pricedSku(manager, "named-fee", 500, { customerRule: "person" });
    expect(await till.post(`/terminal/orders/${closed}/lines`, lineOf(fee))).toMatchObject(
      refused(422, "CUSTOMER_REQUIRED"),
    );
    const linked = await test.query(sql`select id from pos_orders where linked_order_id = ${closed}`);
    expect(linked).toEqual([]);
  });
});

type TheirIds = { readonly order: string; readonly line: string };

describe("another tenant's order and line", () => {
  let theirs: TheirIds;

  beforeAll(async () => {
    const other = await test.addTenant("Other", "other@example.com");
    const theirManager = await signedIn(test, other, "other@example.com");
    const theirCashier = await addStaff(theirManager, other, "Theo", null);
    const theirTill = await pair(test, theirManager, other.storeId, "T1");
    const headers = deviceHeaders(theirTill, await sessionAt(test, theirTill, theirCashier));
    const sku = await pricedSku(theirManager, "theirs", 1000);
    const order = test.deps.newId<"Order">();
    await send(test, "POST", "/terminal/orders", { id: order, number: "T1-00001" }, headers);
    const line = lineOf(sku);
    await send(test, "POST", `/terminal/orders/${order}/lines`, line, headers);
    theirs = { order, line: line.id };
  });

  it.each([
    ["void the order", (till: Till) => voidOrder(till, theirs.order, 2)],
    ["void a line", (till: Till) => voidLine(till, theirs.order, theirs.line, 2)],
    ["void their line on my order", (till: Till, mine: string) => voidLine(till, mine, theirs.line, 2)],
    ["split a line", (till: Till) => split(till, theirs.order, theirs.line, 2, { amount: 1 })],
    ["split their line on my order", (till: Till, mine: string) => split(till, mine, theirs.line, 2, { amount: 1 })],
    ["move a line", (till: Till, mine: string) => move(till, theirs.order, theirs.line, mine, 2)],
    ["move their line on my order", (till: Till, mine: string) => move(till, mine, theirs.line, theirs.order, 2)],
    [
      "move my line to their order",
      (till: Till, mine: string, line: string) => move(till, mine, line, theirs.order, 2),
    ],
  ])("are not found to %s", async (_change, attempt) => {
    const till = await newTill();
    const order = await till.open();
    const line = await addLine(till, order);
    expect(await attempt(till, order, line.id)).toEqual(NOT_FOUND);
    expect(await orderOf(till, order)).toMatchObject({ version: 2, lines: [line] });
  });
});

describe("voiding a line", () => {
  it("keeps the line as void, with its reason, and leaves it out of the total", async () => {
    const till = await newTill();
    const order = await till.open();
    const wrong = await addLine(till, order);
    const kept = await addLine(till, order, 2);
    const answer = await voidLine(till, order, wrong.id, 3);
    const data = {
      version: 4,
      total: 2000,
      lines: [
        { id: wrong.id, status: "void", voidReason: "Wrong item", net: 1000 },
        { id: kept.id, status: "active", voidReason: null, net: 2000 },
      ],
    };
    expect(answer).toMatchObject({ status: 200, body: { data } });
    expect(await orderOf(till, order)).toMatchObject(data);
  });

  it("needs a reason", async () => {
    const till = await newTill();
    const order = await till.open();
    const line = await addLine(till, order);
    expect(await voidLine(till, order, line.id, 2, " ")).toMatchObject(refused(400, "VALIDATION_ERROR"));
  });

  it("answers a resend as it did, and refuses a second void", async () => {
    const till = await newTill();
    const order = await till.open();
    const line = await addLine(till, order);
    const body = { status: "void", reason: "Spilt", ...command(2) };
    const first = await till.patch(`/terminal/orders/${order}/lines/${line.id}`, body);
    expect(first.status).toBe(200);
    expect(await till.patch(`/terminal/orders/${order}/lines/${line.id}`, body)).toEqual(first);
    expect(await voidLine(till, order, line.id, 3)).toMatchObject(refused(409, "LINE_VOID"));
  });
});
