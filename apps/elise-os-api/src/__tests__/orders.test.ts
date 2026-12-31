import { OrderLineSchema } from "@repo/contracts";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { z } from "zod";

import { openTestApp, type TestApp } from "./harness.ts";
import {
  addStaff,
  addStore,
  deviceHeaders,
  NOT_FOUND,
  pair,
  PIN,
  send,
  sessionAt,
  signedIn,
  type Manager,
  type Tenant,
} from "./terminal-harness.ts";

type Body = Parameters<typeof send>[3];

type ManagerBody = Parameters<Manager["call"]>[2];

const ChannelsAnswerSchema = z.object({ data: z.array(z.object({ id: z.uuid(), key: z.string() })) });
const ListsAnswerSchema = z.object({ data: z.array(z.looseObject({ id: z.uuid(), standard: z.boolean() })) });
const CreatedSchema = z.object({ data: z.object({ id: z.uuid() }) });

const make = async (path: string, body: ManagerBody, by: Manager = manager) => {
  const answer = await by.call("POST", path, body);
  expect(answer).toMatchObject({ status: 201 });
  return CreatedSchema.parse(answer.body).data.id;
};

const standardListOf = async (by: Manager) => {
  const { data } = ListsAnswerSchema.parse((await by.call("GET", "/pos/price-lists")).body);
  return z.uuid().parse(data.find((list) => list.standard)?.id);
};

const priceRow = (listId: string, skuId: string, price: number, by: Manager = manager) =>
  make(`/pos/price-lists/${listId}/price-rows`, { skuId, price, effectiveFrom: "2026-01-01" }, by);

const newCatalogue = async (by: Manager, label: string) => {
  const categoryId = await make("/pos/categories", { name: `${label} category` }, by);
  const taxClassId = await make("/pos/tax-classes", { key: label, name: `${label} tax` }, by);
  const productId = await make("/pos/products", { categoryId, name: `${label} product` }, by);
  const standardListId = await standardListOf(by);
  let skus = 0;
  const sku = async (extra: Record<string, string | boolean> = {}, inProduct: string = productId) => {
    skus += 1;
    const body = { code: `${label}-${skus}`, taxClassId, ...extra };
    return make(`/pos/products/${inProduct}/skus`, body, by);
  };
  const priced = async (price: number, extra: Record<string, string | boolean> = {}) => {
    const skuId = await sku(extra);
    return { skuId, standardRowId: await priceRow(standardListId, skuId, price, by) };
  };
  return { categoryId, taxClassId, productId, standardListId, sku, priced };
};

let shop: Awaited<ReturnType<typeof newCatalogue>>;
let promoListId: string;

let test: TestApp;
let acme: Tenant;
let manager: Manager;
let cashier: string;
let counter: string;
let tills = 0;

beforeAll(async () => {
  test = await openTestApp();
  acme = await test.addTenant("Acme", "acme@example.com");
  manager = await signedIn(test, acme, "acme@example.com");
  cashier = await addStaff(manager, acme, "Cora", [acme.storeId]);
  const channels = ChannelsAnswerSchema.parse((await manager.call("GET", "/pos/channels")).body).data;
  counter = z.uuid().parse(channels.find((channel) => channel.key === "counter")?.id);
  shop = await newCatalogue(manager, "shop");
  promoListId = await make("/pos/price-lists", { name: "Promo", priority: 10 });
});

const openOrder = async (till: Awaited<ReturnType<typeof newTill>>, extra: Record<string, string> = {}) => {
  const id = orderId();
  const answer = await till.post("/terminal/orders", { id, number: till.number(1), ...extra });
  expect(answer).toMatchObject({ status: 201 });
  return id;
};

const lineOf = (skuId: string, extra: Record<string, z.core.util.JSONType> = {}) => ({
  id: test.deps.newId<"OrderLine">(),
  skuId,
  quantity: 1,
  priceDataVersion: 3,
  ...extra,
});

const addLine = (till: Awaited<ReturnType<typeof newTill>>, order: string, line: Body) =>
  till.post(`/terminal/orders/${order}/lines`, line);

describe("adding a line", () => {
  it("stores what it was sold at, and a later price change leaves it alone", async () => {
    const till = await newTill();
    const ball = await shop.priced(30000);
    const promoRowId = await priceRow(promoListId, ball.skuId, 25000);
    const order = await openOrder(till);
    const sent = lineOf(ball.skuId, { quantity: 2 });
    const line = {
      id: sent.id,
      orderId: order,
      status: "active",
      voidReason: null,
      splitFromLineId: null,
      skuId: ball.skuId,
      quantity: 2,
      modifiers: [],
      taxClassId: shop.taxClassId,
      standardPrice: 30000,
      unitPrice: 25000,
      priceRowId: promoRowId,
      priceDataVersion: 3,
      net: 50000,
      note: null,
      serviceTime: null,
      postedBy: cashier,
      postedAt: "2027-01-15T02:00:00.000Z",
      terminalId: till.terminal.id,
      bundle: null,
    };
    expect(await addLine(till, order, sent)).toEqual({ status: 201, body: { data: line, error: null } });

    await make(`/pos/price-lists/${promoListId}/price-rows`, {
      skuId: ball.skuId,
      price: 10000,
      effectiveFrom: "2027-01-01",
    });
    expect(await addLine(till, order, sent)).toEqual({ status: 201, body: { data: line, error: null } });
    expect(await till.get(`/terminal/orders/${order}`)).toMatchObject({
      body: { data: { total: 50000, version: 2, lines: [line] } },
    });
  });

  it("refuses a line ID already used on another order", async () => {
    const till = await newTill();
    const tee = await shop.priced(1000);
    const [first, second] = [await openOrder(till), await openOrder(till, { number: till.number(2) })];
    const line = lineOf(tee.skuId);
    await addLine(till, first, line);
    expect(await addLine(till, second, line)).toMatchObject(refused(409, "ORDER_LINE_ID_TAKEN"));
  });

  it("refuses an add-on as a line of its own", async () => {
    const till = await newTill();
    const rice = await shop.priced(5000, { soldAlone: false });
    const order = await openOrder(till);
    expect(await addLine(till, order, lineOf(rice.skuId))).toMatchObject(refused(409, "SKU_NOT_SOLD_ALONE"));
  });

  it("refuses a bundle as a line of its own", async () => {
    const till = await newTill();
    const fee = await shop.priced(10000);
    const bundle = await shop.priced(15000);
    await test.query(sql`insert into pos_bundles (tenant_id, sku_id) values (${acme.tenantId}, ${bundle.skuId})`);
    await test.query(sql`
      insert into pos_bundle_components (tenant_id, bundle_sku_id, position, sku_id, quantity, pricing)
      values (${acme.tenantId}, ${bundle.skuId}, 1, ${fee.skuId}, 1, 'share')`);
    const order = await openOrder(till);
    expect(await addLine(till, order, lineOf(bundle.skuId))).toMatchObject(refused(409, "SKU_IS_BUNDLE"));
  });
});

const ChoiceSchema = z.object({ id: z.uuid() });
const ModifierGroupAnswerSchema = z.object({ data: z.object({ choices: z.tuple([ChoiceSchema, ChoiceSchema]) }) });
const LineAnswerSchema = z.object({ data: OrderLineSchema });

const newMeal = async () => {
  const meals = await newCatalogue(manager, `meal${tills}`);
  const meal = await meals.priced(20000);
  const rice = await meals.priced(5000, { soldAlone: false });
  const egg = await meals.priced(2500, { soldAlone: false });
  const groupId = await make("/pos/modifier-groups", {
    name: "Extras",
    required: true,
    minPicks: 1,
    maxPicks: 2,
    choices: [{ skuId: rice.skuId }, { skuId: egg.skuId }],
  });
  await manager.call("PUT", `/pos/products/${meals.productId}/modifier-groups/${groupId}`, {});
  const { data } = ModifierGroupAnswerSchema.parse((await manager.call("GET", `/pos/modifier-groups/${groupId}`)).body);
  const [riceChoice, eggChoice] = [{ choiceId: data.choices[0].id }, { choiceId: data.choices[1].id }];
  return { meals, meal, rice, egg, riceChoice, eggChoice };
};

describe("a line's modifier choices", () => {
  it("are stored with their prices and counted into the net", async () => {
    const till = await newTill();
    const { meals, meal, rice, egg, riceChoice, eggChoice } = await newMeal();
    const order = await openOrder(till);
    const sent = lineOf(meal.skuId, { quantity: 3, modifiers: [riceChoice, eggChoice] });
    const answer = await addLine(till, order, sent);
    const choice = (picked: typeof riceChoice, sku: typeof rice, price: number) => ({
      ...picked,
      skuId: sku.skuId,
      taxClassId: meals.taxClassId,
      standardPrice: price,
      unitPrice: price,
      priceRowId: sku.standardRowId,
    });
    expect(answer).toMatchObject({
      status: 201,
      body: {
        data: {
          unitPrice: 20000,
          modifiers: [choice(riceChoice, rice, 5000), choice(eggChoice, egg, 2500)],
          net: 82500,
        },
      },
    });
    expect(await till.get(`/terminal/orders/${order}`)).toMatchObject({
      body: { data: { total: 82500, lines: [LineAnswerSchema.parse(answer.body).data] } },
    });
  });

  it("must keep to the group's minimum and maximum", async () => {
    const till = await newTill();
    const { meal, riceChoice } = await newMeal();
    const order = await openOrder(till);
    for (const modifiers of [[], [riceChoice, riceChoice, riceChoice]]) {
      expect(await addLine(till, order, lineOf(meal.skuId, { modifiers }))).toMatchObject(
        refused(422, "MODIFIER_PICKS"),
      );
    }
  });

  it.each([
    ["is archived", (skuId: string) => sql`update pos_skus set archived = true where id = ${skuId}`],
    [
      "belongs to an archived product",
      (skuId: string) =>
        sql`update pos_products set archived = true where id = (select product_id from pos_skus where id = ${skuId})`,
    ],
  ])("refuses a choice whose SKU %s", async (_, archive) => {
    const till = await newTill();
    const { meals, meal, riceChoice } = await newMeal();
    const sideId = await make("/pos/products", { categoryId: meals.categoryId, name: `side ${tills}` });
    const side = await meals.sku({ soldAlone: false }, sideId);
    await make(`/pos/price-lists/${meals.standardListId}/price-rows`, {
      skuId: side,
      price: 100,
      effectiveFrom: "2026-01-01",
    });
    await test.query(sql`update pos_modifier_choices set sku_id = ${side} where id = ${riceChoice.choiceId}`);
    await test.query(archive(side));
    const order = await openOrder(till);
    expect(await addLine(till, order, lineOf(meal.skuId, { modifiers: [riceChoice] }))).toMatchObject(
      refused(409, "SKU_ARCHIVED"),
    );
  });

  it("refuses a SKU of an archived product", async () => {
    const till = await newTill();
    const { productId, priced } = await newCatalogue(manager, `gone${tills}`);
    const tee = await priced(1000);
    await test.query(sql`update pos_products set archived = true where id = ${productId}`);
    const order = await openOrder(till);
    expect(await addLine(till, order, lineOf(tee.skuId))).toMatchObject(refused(409, "SKU_ARCHIVED"));
  });

  it("must be offered by the SKU's product", async () => {
    const till = await newTill();
    const { riceChoice } = await newMeal();
    const tee = await shop.priced(1000);
    const order = await openOrder(till);
    expect(await addLine(till, order, lineOf(tee.skuId, { modifiers: [riceChoice] }))).toMatchObject(
      refused(422, "MODIFIER_NOT_OFFERED"),
    );
  });
});

const newCustomer = async (kind: "person" | "organisation", by: Manager = manager) =>
  make("/parties", { kind, name: `A ${kind}`, customer: true }, by);

describe("a SKU's customer rule", () => {
  it.each([
    ["person", "none"],
    ["person", "organisation"],
    ["any", "none"],
  ])("refuses a %s SKU on an order whose customer is %s", async (customerRule, who) => {
    const till = await newTill();
    const fee = await shop.priced(1000, { customerRule });
    const extra = who === "none" ? {} : { customerId: await newCustomer("organisation") };
    const order = await openOrder(till, extra);
    expect(await addLine(till, order, lineOf(fee.skuId))).toMatchObject(refused(422, "CUSTOMER_REQUIRED"));
  });

  it.each([
    ["person", "person"],
    ["any", "person"],
    ["any", "organisation"],
  ] as const)("accepts a %s SKU on an order whose customer is a %s", async (customerRule, kind) => {
    const till = await newTill();
    const fee = await shop.priced(1000, { customerRule });
    const order = await openOrder(till, { customerId: await newCustomer(kind) });
    expect((await addLine(till, order, lineOf(fee.skuId))).status).toBe(201);
  });

  it("holds for a modifier choice's SKU too", async () => {
    const till = await newTill();
    const { meal, riceChoice, rice } = await newMeal();
    await test.query(sql`update pos_skus set customer_rule = 'any' where id = ${rice.skuId}`);
    const order = await openOrder(till);
    expect(await addLine(till, order, lineOf(meal.skuId, { modifiers: [riceChoice] }))).toMatchObject(
      refused(422, "CUSTOMER_REQUIRED"),
    );
  });
});

describe("a customer's group", () => {
  it("decides the price of their line", async () => {
    const till = await newTill();
    const fee = await shop.priced(10000);
    const groupId = await make("/customer-groups", { key: "member", name: "Member" });
    const listId = await make("/pos/price-lists", { name: "Members", priority: 20 });
    await make(`/pos/price-lists/${listId}/price-rows`, {
      skuId: fee.skuId,
      price: 8000,
      effectiveFrom: "2026-01-01",
      customerGroupId: groupId,
    });
    const customerId = await newCustomer("person");
    await manager.call("PUT", `/parties/${customerId}/customer`, { customerGroupId: groupId });
    const order = await openOrder(till, { customerId });
    expect(await addLine(till, order, lineOf(fee.skuId))).toMatchObject({
      body: { data: { unitPrice: 8000, standardPrice: 10000 } },
    });
  });
});

describe("an order group", () => {
  it.each(["person", "organisation"] as const)("takes a customer who is a %s as organiser", async (kind) => {
    const till = await newTill();
    const organiserId = await newCustomer(kind);
    const group = { id: test.deps.newId<"OrderGroup">(), name: "Flight 7", organiserId };
    const made = { status: 201, body: { data: group, error: null } };
    expect(await till.post("/terminal/order-groups", group)).toEqual(made);
    expect(await till.post("/terminal/order-groups", group)).toEqual(made);
    const first = await openOrder(till, { orderGroupId: group.id });
    const second = await openOrder(till, { orderGroupId: group.id, number: till.number(2) });
    for (const order of [first, second]) {
      expect(await till.get(`/terminal/orders/${order}`)).toMatchObject({ body: { data: { orderGroupId: group.id } } });
    }
  });

  it("needs no organiser", async () => {
    const till = await newTill();
    const id = test.deps.newId<"OrderGroup">();
    expect(await till.post("/terminal/order-groups", { id, name: "Table 3" })).toMatchObject({
      status: 201,
      body: { data: { id, name: "Table 3", organiserId: null } },
    });
  });

  it("refuses an ID that another store used", async () => {
    const annex = await addStore(test, acme);
    const reliefAnywhere = await addStaff(manager, acme, "Ann", null);
    const elsewhere = await pair(test, manager, annex, "AN1");
    const theirs = deviceHeaders(elsewhere, await sessionAt(test, elsewhere, reliefAnywhere));
    const id = test.deps.newId<"OrderGroup">();
    await send(test, "POST", "/terminal/order-groups", { id, name: "Annex flight" }, theirs);
    const till = await newTill();
    expect(await till.post("/terminal/order-groups", { id, name: "Flight" })).toMatchObject(
      refused(409, "ORDER_GROUP_ID_TAKEN"),
    );
    expect(await till.post("/terminal/orders", { id: orderId(), number: till.number(1), orderGroupId: id })).toEqual(
      NOT_FOUND,
    );
  });
});

describe("another store's order", () => {
  it("is not found, and takes no line", async () => {
    const annex = await addStore(test, acme);
    const staffId = await addStaff(manager, acme, "Ari", null);
    const elsewhere = await pair(test, manager, annex, "AN2");
    const theirs = deviceHeaders(elsewhere, await sessionAt(test, elsewhere, staffId));
    const id = orderId();
    await send(test, "POST", "/terminal/orders", { id, number: "AN2-00001" }, theirs);
    const till = await newTill();
    const tee = await shop.priced(1000);
    expect(await till.get(`/terminal/orders/${id}`)).toEqual(NOT_FOUND);
    expect(await addLine(till, id, lineOf(tee.skuId))).toEqual(NOT_FOUND);
  });
});

describe("closing a shift", () => {
  it("leaves the open orders open", async () => {
    const till = await newTill();
    const tee = await shop.priced(1000);
    const shiftId = test.deps.newId<"Shift">();
    await till.post("/terminal/shifts", { id: shiftId, openingFloat: 0 });
    const order = await openOrder(till);
    await addLine(till, order, lineOf(tee.skuId));
    const close = { status: "closed", commandId: test.deps.newId<"Command">(), countedCash: 0, reason: "Handover" };
    expect((await till.patch(`/terminal/shifts/${shiftId}`, close)).status).toBe(200);
    expect(await till.get(`/terminal/orders/${order}`)).toMatchObject({
      status: 200,
      body: { data: { status: "open", total: 1000 } },
    });
    expect((await addLine(till, order, lineOf(tee.skuId))).status).toBe(201);
  });
});

describe("the till's customer routes", () => {
  it("add a customer by name, and find customers only", async () => {
    const till = await newTill();
    const command = {
      commandId: test.deps.newId<"Command">(),
      partyId: test.deps.newId<"Party">(),
      name: "Walk-in Wendy",
    };
    const added = { status: 201, body: { data: { id: command.partyId, name: "Walk-in Wendy" }, error: null } };
    expect(await till.post("/terminal/customers", command)).toEqual(added);
    expect(await till.post("/terminal/customers", command)).toEqual(added);
    const another = { ...command, partyId: test.deps.newId<"Customer">() };
    expect(await till.post("/terminal/customers", another)).toMatchObject({
      status: 409,
      body: { data: null, error: { code: "COMMAND_ID_TAKEN" } },
    });
    await make("/parties", { kind: "person", name: "Walk-in Supplier" });
    expect(await till.get("/terminal/customers?q=walk-in")).toEqual({
      status: 200,
      body: { data: [{ id: command.partyId, kind: "person", name: "Walk-in Wendy" }], error: null },
    });
  });

  it("need a staff session", async () => {
    const till = await newTill();
    const headers = deviceHeaders(till.terminal);
    expect(await send(test, "GET", "/terminal/customers", undefined, headers)).toMatchObject(
      refused(401, "UNAUTHORIZED"),
    );
  });
});

type TheirIds = {
  readonly order: string;
  readonly customer: string;
  readonly group: string;
  readonly channel: string;
  readonly sku: string;
  readonly choice: string;
  readonly line: string;
};

describe("another tenant's rows", () => {
  let till: Awaited<ReturnType<typeof newTill>>;
  let theirs: TheirIds;

  beforeAll(async () => {
    const other = await test.addTenant("Other", "other@example.com");
    const theirManager = await signedIn(test, other, "other@example.com");
    const theirCashier = await addStaff(theirManager, other, "Theo", null);
    const theirTill = await pair(test, theirManager, other.storeId, "T1");
    const headers = deviceHeaders(theirTill, await sessionAt(test, theirTill, theirCashier));
    const catalogue = await newCatalogue(theirManager, "theirs");
    const sku = await catalogue.priced(1000);
    const addOn = await catalogue.priced(100, { soldAlone: false });
    const groupId = await make(
      "/pos/modifier-groups",
      { name: "Theirs", choices: [{ skuId: addOn.skuId }] },
      theirManager,
    );
    const { data } = z
      .object({ data: z.object({ choices: z.tuple([ChoiceSchema]) }) })
      .parse((await theirManager.call("GET", `/pos/modifier-groups/${groupId}`)).body);
    const channels = ChannelsAnswerSchema.parse((await theirManager.call("GET", "/pos/channels")).body).data;
    const customer = await make("/parties", { kind: "person", name: "Theo's regular", customer: true }, theirManager);
    const group = test.deps.newId<"OrderGroup">();
    await send(test, "POST", "/terminal/order-groups", { id: group, name: "Theirs" }, headers);
    const order = orderId();
    await send(test, "POST", "/terminal/orders", { id: order, number: "T1-00001", customerId: customer }, headers);
    const line = lineOf(sku.skuId);
    await send(test, "POST", `/terminal/orders/${order}/lines`, line, headers);
    theirs = {
      order,
      customer,
      group,
      channel: z.uuid().parse(channels[0]?.id),
      sku: sku.skuId,
      choice: data.choices[0].id,
      line: line.id,
    };
    till = await newTill();
  });

  it("are not found as an order, nor take a line", async () => {
    const tee = await shop.priced(1000);
    expect(await till.get(`/terminal/orders/${theirs.order}`)).toEqual(NOT_FOUND);
    expect(await addLine(till, theirs.order, lineOf(tee.skuId))).toEqual(NOT_FOUND);
  });

  it.each(["customerId", "orderGroupId", "channelId"] as const)("are not found as an order's %s", async (field) => {
    const ids = { customerId: theirs.customer, orderGroupId: theirs.group, channelId: theirs.channel };
    const command = { id: orderId(), number: till.number(50), [field]: ids[field] };
    expect(await till.post("/terminal/orders", command)).toEqual(NOT_FOUND);
  });

  it("are not found as an order group's organiser", async () => {
    const group = { id: test.deps.newId<"OrderGroup">(), name: "Mine", organiserId: theirs.customer };
    expect(await till.post("/terminal/order-groups", group)).toEqual(NOT_FOUND);
  });

  it("are not found as a line's SKU or modifier choice", async () => {
    const tee = await shop.priced(1000);
    const order = await openOrder(till);
    expect(await addLine(till, order, lineOf(theirs.sku))).toEqual(NOT_FOUND);
    const picked = lineOf(tee.skuId, { modifiers: [{ choiceId: theirs.choice }] });
    expect(await addLine(till, order, picked)).toEqual(NOT_FOUND);
  });

  it("are left alone by an ID that reuses theirs", async () => {
    const tee = await shop.priced(1000);
    const order = await openOrder(till, { number: till.number(60) });
    expect(await addLine(till, order, { ...lineOf(tee.skuId), id: theirs.line })).toMatchObject({
      status: 201,
      body: { data: { skuId: tee.skuId } },
    });
    expect(await till.post("/terminal/orders", { id: theirs.order, number: till.number(61) })).toMatchObject({
      status: 201,
      body: { data: { customerId: null, lines: [] } },
    });
    expect(await till.post("/terminal/order-groups", { id: theirs.group, name: "Mine" })).toMatchObject({
      status: 201,
      body: { data: { name: "Mine" } },
    });
    const quickAdd = { commandId: test.deps.newId<"Command">(), partyId: theirs.customer, name: "My walk-in" };
    expect(await till.post("/terminal/customers", quickAdd)).toMatchObject({
      status: 201,
      body: { data: { id: theirs.customer, name: "My walk-in" } },
    });
  });

  it("are not found by the customer lookup", async () => {
    expect(await till.get("/terminal/customers?q=regular")).toEqual({ status: 200, body: { data: [], error: null } });
  });
});

describe("the orders of a tenant with the POS off", () => {
  it.each(["/terminal/orders", "/terminal/order-groups"])("refuse %s", async (path) => {
    const till = await newTill();
    await test.query(sql`update tenant_modules set enabled = false where tenant_id = ${acme.tenantId}`);
    const answer = await till.post(path, {});
    await test.query(sql`update tenant_modules set enabled = true where tenant_id = ${acme.tenantId}`);
    expect(answer).toMatchObject(refused(403, "MODULE_OFF"));
  });
});

describe("an open-price line", () => {
  const openSku = () => shop.sku({ openPrice: true });

  it("is sold at the typed price, with its note", async () => {
    const till = await newTill();
    const skuId = await openSku();
    const order = await openOrder(till);
    expect(await addLine(till, order, lineOf(skuId, { price: 12500, note: "Lost towel", quantity: 2 }))).toMatchObject({
      status: 201,
      body: { data: { unitPrice: 12500, standardPrice: 12500, priceRowId: null, note: "Lost towel", net: 25000 } },
    });
  });

  it.each([
    ["OPEN_PRICE_NEEDS_NOTE", { price: 100 }],
    ["OPEN_PRICE", { note: "Towel" }],
  ])("is refused with %s", async (code, extra) => {
    const till = await newTill();
    const skuId = await openSku();
    const order = await openOrder(till);
    expect(await addLine(till, order, lineOf(skuId, extra))).toMatchObject({ body: { error: { code } } });
  });

  it("is refused for staff without the price-override permission", async () => {
    const till = await newTill();
    const skuId = await openSku();
    const roleId = test.deps.newId<"Role">();
    await test.query(sql`
      insert into access_roles (tenant_id, id, name, permissions)
      values (${acme.tenantId}, ${roleId}, 'Trainee', '{}')`);
    const trainee = await make("/staff", { name: "Tam", roleId, storeIds: null, pin: PIN });
    const headers = deviceHeaders(till.terminal, await sessionAt(test, till.terminal, trainee));
    const order = await openOrder(till);
    const line = lineOf(skuId, { price: 100, note: "Towel" });
    expect(await send(test, "POST", `/terminal/orders/${order}/lines`, line, headers)).toMatchObject(
      refused(403, "FORBIDDEN"),
    );
  });

  it("is the only line that takes a typed price", async () => {
    const till = await newTill();
    const fee = await shop.priced(10000);
    const order = await openOrder(till);
    expect(await addLine(till, order, lineOf(fee.skuId, { price: 1 }))).toMatchObject(refused(422, "PRICE_NOT_OPEN"));
  });
});

afterAll(async () => {
  await test.close();
});

const newTill = async (storeId: string = acme.storeId) => {
  tills += 1;
  const code = `FD${tills}`;
  const terminal = await pair(test, manager, storeId, code);
  const headers = deviceHeaders(terminal, await sessionAt(test, terminal, cashier));
  return {
    terminal,
    number: (counterValue: number) => `${code}-${String(counterValue).padStart(5, "0")}`,
    get: (path: string) => send(test, "GET", path, undefined, headers),
    post: (path: string, body: Body) => send(test, "POST", path, body, headers),
    patch: (path: string, body: Body) => send(test, "PATCH", path, body, headers),
  };
};

const orderId = () => test.deps.newId<"Order">();
const refused = (status: number, code: string) => ({ status, body: { data: null, error: { code } } });

describe("opening an order", () => {
  it("takes the client's ID and the terminal's number, and a resend changes nothing", async () => {
    const till = await newTill();
    const command = { id: orderId(), number: till.number(153) };
    const order = {
      id: command.id,
      number: command.number,
      status: "open",
      version: 1,
      customerId: null,
      orderGroupId: null,
      channelId: counter,
      linkedOrderId: null,
      externalId: null,
      type: null,
      openedBy: cashier,
      openedAt: "2027-01-15T02:00:00.000Z",
      total: 0,
      lines: [],
    };
    const opened = { status: 201, body: { data: order, error: null } };
    expect(await till.post("/terminal/orders", command)).toEqual(opened);
    expect(await till.post("/terminal/orders", command)).toEqual(opened);
    expect(await till.get(`/terminal/orders/${command.id}`)).toEqual({ ...opened, status: 200 });
  });

  it("accepts a gap in the terminal's numbers", async () => {
    const till = await newTill();
    await till.post("/terminal/orders", { id: orderId(), number: till.number(1) });
    expect(await till.post("/terminal/orders", { id: orderId(), number: till.number(9) })).toMatchObject({
      status: 201,
      body: { data: { number: till.number(9) } },
    });
  });

  it("refuses a number the terminal already used", async () => {
    const till = await newTill();
    await till.post("/terminal/orders", { id: orderId(), number: till.number(7) });
    expect(await till.post("/terminal/orders", { id: orderId(), number: till.number(7) })).toMatchObject(
      refused(409, "ORDER_NUMBER_TAKEN"),
    );
  });

  it("refuses a number with another terminal's code", async () => {
    const [mine, next] = [await newTill(), await newTill()];
    expect(await mine.post("/terminal/orders", { id: orderId(), number: next.number(1) })).toMatchObject(
      refused(422, "ORDER_NUMBER_WRONG_TERMINAL"),
    );
  });

  it("refuses an ID that another terminal used", async () => {
    const [mine, next] = [await newTill(), await newTill()];
    const id = orderId();
    await mine.post("/terminal/orders", { id, number: mine.number(1) });
    expect(await next.post("/terminal/orders", { id, number: next.number(1) })).toMatchObject(
      refused(409, "ORDER_ID_TAKEN"),
    );
  });
});
