import { TerminalCopySchema } from "@repo/contracts";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { z } from "zod";

import { openTestApp, type TestApp } from "./harness.ts";
import { seededCash } from "./sync-harness.ts";
import {
  addStaff,
  addStore,
  deviceHeaders,
  pair,
  send,
  sessionAt,
  signedIn,
  type Manager,
  type Tenant,
  type Terminal,
} from "./terminal-harness.ts";

type ManagerBody = Parameters<Manager["call"]>[2];

const CreatedSchema = z.object({ data: z.object({ id: z.uuid() }) });
const ListsSchema = z.object({ data: z.array(z.looseObject({ id: z.uuid(), standard: z.boolean() })) });
const CopyAnswerSchema = z.object({ data: TerminalCopySchema });

let test: TestApp;
let tenants = 0;

beforeAll(async () => {
  test = await openTestApp();
});

afterAll(async () => {
  await test.close();
});

const make = async (by: Manager, path: string, body: ManagerBody, method = "POST") => {
  const answer = await by.call(method, path, body);
  expect(answer.body).toMatchObject({ error: null });
  return CreatedSchema.parse(answer.body).data.id;
};

const openShop = async () => {
  tenants += 1;
  const email = `manager-${tenants}@example.com`;
  const tenant: Tenant = await test.addTenant(`Shop ${tenants}`, email);
  const manager = await signedIn(test, tenant, email);
  const till = await pair(test, manager, tenant.storeId, "T1");
  return { tenant, manager, till };
};

type Shop = Awaited<ReturnType<typeof openShop>>;

const standardListOf = async (manager: Manager) => {
  const { data } = ListsSchema.parse((await manager.call("GET", "/pos/price-lists")).body);
  return z.uuid().parse(data.find((list) => list.standard)?.id);
};

const addRow = (manager: Manager, listId: string, skuId: string, price: number) =>
  make(manager, `/pos/price-lists/${listId}/price-rows`, { skuId, price, effectiveFrom: "2026-01-01" });

const stock = async ({ manager }: Shop, label: string) => {
  const categoryId = await make(manager, "/pos/categories", { name: `${label} category` });
  const taxClassId = await make(manager, "/pos/tax-classes", { key: label, name: `${label} tax` });
  const productId = await make(manager, "/pos/products", { categoryId, name: `${label} product` });
  const skuId = await make(manager, `/pos/products/${productId}/skus`, { code: label, taxClassId });
  const standardListId = await standardListOf(manager);
  const priceRowId = await addRow(manager, standardListId, skuId, 30000);
  return { categoryId, taxClassId, productId, skuId, standardListId, priceRowId };
};

const otherSku = ({ manager }: Shop, goods: Awaited<ReturnType<typeof stock>>) =>
  make(manager, `/pos/products/${goods.productId}/skus`, { code: "spare", taxClassId: goods.taxClassId });

const download = (till: Terminal) => send(test, "GET", "/terminal/copy", undefined, deviceHeaders(till));

const copyOf = async (till: Terminal) => {
  const answer = await download(till);
  expect(answer).toMatchObject({ status: 200 });
  return CopyAnswerSchema.parse(answer.body).data;
};

const ids = (rows: readonly { readonly id: string }[]) => rows.map((row) => row.id);

describe("the copy's catalogue and prices", () => {
  it("holds the store, its holidays, the catalogue and the price data version", async () => {
    const shop = await openShop();
    const goods = await stock(shop, "ball");
    await shop.manager.call("PUT", `/stores/${shop.tenant.storeId}/holidays/2027-04-09`, { name: "Valor Day" });
    const copy = await copyOf(shop.till);
    expect(copy.store).toEqual({
      id: shop.tenant.storeId,
      name: "Shop 1 main",
      timezone: "Asia/Manila",
      dayCutoffMinutes: 240,
      holidays: [{ date: "2027-04-09", name: "Valor Day" }],
    });
    expect(ids(copy.catalogue.categories)).toEqual([goods.categoryId]);
    expect(ids(copy.catalogue.taxClasses)).toEqual([goods.taxClassId]);
    expect(copy.catalogue.channels).toMatchObject([{ key: "counter" }]);
    expect(copy.catalogue.products).toMatchObject([{ id: goods.productId, modifierGroupIds: [] }]);
    expect(copy.catalogue.skus).toMatchObject([{ id: goods.skuId, code: "ball", archived: false }]);
    expect(copy.catalogue.skus[0]).not.toHaveProperty("unitCost");
    expect(copy.prices.rows).toMatchObject([{ id: goods.priceRowId, price: 30000 }]);
    await addRow(shop.manager, goods.standardListId, await otherSku(shop, goods), 100);
    expect((await copyOf(shop.till)).prices.version).toBeGreaterThan(copy.prices.version);
  });

  it("holds every price list that can apply at the store, with its rows, and no other", async () => {
    const shop = await openShop();
    const goods = await stock(shop, "glove");
    const annex = await addStore(test, shop.tenant);
    const list = async (name: string, extra: Record<string, z.core.util.JSONType>) => {
      const listId = await make(shop.manager, "/pos/price-lists", { name, priority: 10, ...extra });
      await addRow(shop.manager, listId, goods.skuId, 25000);
      return listId;
    };
    const everywhere = await list("Everywhere", {});
    const here = await list("Here", { storeIds: [shop.tenant.storeId] });
    await list("Annex only", { storeIds: [annex] });
    await list("Off", { active: false });
    const gone = await list("Gone", {});
    await shop.manager.call("PATCH", `/pos/price-lists/${gone}`, { archived: true });

    const { prices } = await copyOf(shop.till);
    const applying = [goods.standardListId, everywhere, here].toSorted();
    expect(ids(prices.lists).toSorted()).toEqual(applying);
    expect(prices.rows.map((row) => row.priceListId).toSorted()).toEqual(applying);
  });

  it("holds modifier groups and bundles as the till offers and sells them", async () => {
    const shop = await openShop();
    const goods = await stock(shop, "meal");
    const addOn = await make(shop.manager, `/pos/products/${goods.productId}/skus`, {
      code: "rice",
      taxClassId: goods.taxClassId,
      soldAlone: false,
    });
    const groupId = await make(shop.manager, "/pos/modifier-groups", {
      name: "Extras",
      choices: [{ skuId: addOn }],
    });
    await shop.manager.call("PUT", `/pos/products/${goods.productId}/modifier-groups/${groupId}`, {});
    await test.query(sql`insert into pos_bundles (tenant_id, sku_id) values (${shop.tenant.tenantId}, ${goods.skuId})`);
    await test.query(sql`
      insert into pos_bundle_components (tenant_id, bundle_sku_id, position, sku_id, quantity, pricing)
      values (${shop.tenant.tenantId}, ${goods.skuId}, 1, ${addOn}, 2, 'share')`);

    const { catalogue } = await copyOf(shop.till);
    expect(catalogue.products).toMatchObject([{ id: goods.productId, modifierGroupIds: [groupId] }]);
    expect(catalogue.modifierGroups).toMatchObject([{ id: groupId, name: "Extras", choices: [{ skuId: addOn }] }]);
    expect(catalogue.bundles).toEqual([
      { skuId: goods.skuId, allOrNothing: false, components: [{ skuId: addOn, quantity: 2, pricing: "share" }] },
    ]);
  });
});

const signedInCashier = async ({ tenant, manager, till }: Shop) => {
  const cashier = await addStaff(manager, tenant, "Cora", [tenant.storeId]);
  return deviceHeaders(till, await sessionAt(test, till, cashier));
};

const post = async (path: string, body: ManagerBody, headers: Record<string, string>) => {
  const answer = await send(test, "POST", path, body, headers);
  expect(answer).toMatchObject({ status: 201 });
};

const openOrder = async (headers: Record<string, string>, number: string, orderGroupId: string | null = null) => {
  const id = test.deps.newId<"Order">();
  await post("/terminal/orders", { id, number, orderGroupId }, headers);
  return id;
};

describe("the copy's orders and shift", () => {
  it("holds the store's open orders with their lines and groups, and no closed order", async () => {
    const shop = await openShop();
    const goods = await stock(shop, "tee");
    const headers = await signedInCashier(shop);
    const groupId = test.deps.newId<"OrderGroup">();
    await post("/terminal/order-groups", { id: groupId, name: "Table 4" }, headers);
    const open = await openOrder(headers, "T1-00001", groupId);
    const lineId = test.deps.newId<"OrderLine">();
    const line = { id: lineId, skuId: goods.skuId, quantity: 2, priceDataVersion: 5 };
    await post(`/terminal/orders/${open}/lines`, line, headers);
    for (const [number, status] of [
      ["T1-00002", "paid"],
      ["T1-00003", "void"],
    ] as const) {
      const closed = await openOrder(headers, number);
      await test.query(sql`update pos_orders set status = ${status} where id = ${closed}`);
    }

    const copy = await copyOf(shop.till);
    expect(copy.openOrders).toMatchObject([
      { id: open, number: "T1-00001", total: 60000, version: 2, lines: [{ id: lineId, net: 60000 }] },
    ]);
    expect(copy.orderGroups).toEqual([{ id: groupId, name: "Table 4", organiserId: null }]);
  });

  it("holds this terminal's open shift, and not another terminal's", async () => {
    const shop = await openShop();
    const headers = await signedInCashier(shop);
    const second = await pair(test, shop.manager, shop.tenant.storeId, "T2");
    expect((await copyOf(shop.till)).openShift).toBeNull();
    const id = test.deps.newId<"Shift">();
    await post("/terminal/shifts", { id, openingFloat: 200000 }, headers);
    expect((await copyOf(shop.till)).openShift).toMatchObject({ id, status: "open", openingFloat: 200000 });
    expect((await copyOf(second)).openShift).toBeNull();
  });
});

describe("the copy's last closed shift", () => {
  it("holds how this terminal's last shift counted out, and no other terminal's", async () => {
    const shop = await openShop();
    const headers = await signedInCashier(shop);
    const second = await pair(test, shop.manager, shop.tenant.storeId, "T2");
    expect((await copyOf(shop.till)).lastClosedShift).toBeNull();
    const id = test.deps.newId<"Shift">();
    await post("/terminal/shifts", { id, openingFloat: 200000 }, headers);
    const close = { status: "closed", commandId: test.deps.newId(), countedCash: 195000, reason: "Short" };
    const answer = await send(test, "PATCH", `/terminal/shifts/${id}`, close, headers);
    expect(answer).toMatchObject({ status: 200 });

    expect((await copyOf(shop.till)).lastClosedShift).toMatchObject({
      id,
      countedCash: 195000,
      expectedCash: 200000,
      variance: -5000,
      reason: "Short",
    });
    expect((await copyOf(second)).lastClosedShift).toBeNull();
  });
});

describe("what a terminal needs to take payment offline", () => {
  it("holds the tenant's tender types and what each open order has been paid", async () => {
    const shop = await openShop();
    const goods = await stock(shop, "cap");
    const headers = await signedInCashier(shop);
    const card = { key: "card", name: "Card", kind: "card", opensDrawer: false, needsReference: true };
    const cardId = await make(shop.manager, "/pos/tender-types", { ...card, givesChange: false, takesTips: false });
    const tenderTypeId = await seededCash(shop.manager);
    await post("/terminal/shifts", { id: test.deps.newId<"Shift">(), openingFloat: 0 }, headers);
    const part = await openOrder(headers, "T1-00001");
    const unpaid = await openOrder(headers, "T1-00002");
    const line = { id: test.deps.newId<"OrderLine">(), skuId: goods.skuId, quantity: 1, priceDataVersion: 5 };
    await post(`/terminal/orders/${part}/lines`, line, headers);
    const allocations = [{ orderId: part, kind: "charge", amount: 10000, version: 2 }];
    const payment = { id: test.deps.newId<"Payment">(), kind: "sale", tenderTypeId, amount: 10000, allocations };
    await post("/terminal/payments", payment, headers);

    const copy = await copyOf(shop.till);
    const cash = { key: "cash", name: "Cash", kind: "cash", opensDrawer: true, needsReference: false };
    expect(copy.tenderTypes).toEqual([
      { id: cardId, ...card, givesChange: false, takesTips: false },
      { id: tenderTypeId, ...cash, givesChange: true, takesTips: true },
    ]);
    expect(copy.openOrders.map(({ id, total, paid }) => ({ id, total, paid }))).toEqual([
      { id: part, total: 30000, paid: 10000 },
      { id: unpaid, total: 0, paid: 0 },
    ]);
  });
});

const RawCopySchema = z.object({ data: z.looseObject({ customers: z.array(z.record(z.string(), z.unknown())) }) });

describe("the copy's customers", () => {
  it("holds name, party kind and customer group only, never ID numbers or addresses", async () => {
    const shop = await openShop();
    const group = (key: string, isDefault: boolean) =>
      make(shop.manager, "/customer-groups", { key, name: key, isDefault });
    const guest = await group("guest", true);
    const member = await group("member", false);
    const person = (name: string) =>
      make(shop.manager, "/parties", {
        kind: "person",
        name,
        customer: true,
        birthDate: "1950-01-01",
        contacts: [{ kind: "email", value: `${name.toLowerCase()}@example.com` }],
        addresses: [{ line1: "1 Fairway Road" }],
        taxIds: [{ kind: "senior", number: "SC-12345" }],
      });
    const ana = await person("Ana");
    await make(shop.manager, `/parties/${ana}/customer`, { customerGroupId: member }, "PUT");
    const ben = await person("Ben");
    const gone = await person("Gone");
    await shop.manager.call("PATCH", `/parties/${gone}`, { archived: true });
    const club = await make(shop.manager, "/parties", { kind: "organisation", name: "Club", customer: true });

    const answer = await download(shop.till);
    expect(RawCopySchema.parse(answer.body).data.customers).toEqual([
      { id: ana, name: "Ana", kind: "person", customerGroupId: member },
      { id: ben, name: "Ben", kind: "person", customerGroupId: guest },
      { id: club, name: "Club", kind: "organisation", customerGroupId: guest },
    ]);
    expect(JSON.stringify(answer.body)).not.toMatch(/SC-12345|SC12345|Fairway|1950-01-01|ana@example\.com/u);
    expect((await copyOf(shop.till)).customerGroups).toMatchObject([
      { id: guest, isDefault: true },
      { id: member, isDefault: false },
    ]);
  });
});

describe("the copy's staff PIN verifiers", () => {
  const namesOf = async (till: Terminal) => (await copyOf(till)).staff.map((staff) => staff.name);

  it("cover only the active staff allowed at the store", async () => {
    const shop = await openShop();
    const annex = await addStore(test, shop.tenant);
    await addStaff(shop.manager, shop.tenant, "Cora", [shop.tenant.storeId]);
    await addStaff(shop.manager, shop.tenant, "Alex", null);
    await addStaff(shop.manager, shop.tenant, "Nina", [annex]);

    const { staff } = await copyOf(shop.till);
    expect(staff.map((member) => member.name)).toEqual(["Alex", "Cora"]);
    for (const member of staff) expect(member.pinVerifier).toMatch(/^pbkdf2-sha256\$100000\$/u);
  });

  it("drop an ended staff member at the next download", async () => {
    const shop = await openShop();
    const cora = await addStaff(shop.manager, shop.tenant, "Cora", [shop.tenant.storeId]);
    await addStaff(shop.manager, shop.tenant, "Rey", [shop.tenant.storeId]);
    expect(await namesOf(shop.till)).toEqual(["Cora", "Rey"]);
    await make(shop.manager, `/staff/${cora}`, { status: "ended" }, "PATCH");
    expect(await namesOf(shop.till)).toEqual(["Rey"]);
  });

  it("drop staff whose PIN was reset", async () => {
    const shop = await openShop();
    await addStaff(shop.manager, shop.tenant, "Cora", [shop.tenant.storeId]);
    const lost = await pair(test, shop.manager, shop.tenant.storeId, "T2");
    expect(await namesOf(shop.till)).toEqual(["Cora"]);
    await shop.manager.call("PATCH", `/terminals/${lost.id}`, { status: "revoked" });
    expect(await namesOf(shop.till)).toEqual([]);
  });
});

const fill = async (shop: Shop, storeId: string, label: string) => {
  const goods = await stock(shop, label);
  const till = await pair(test, shop.manager, storeId, `F${label.toUpperCase()}`);
  const cashier = await addStaff(shop.manager, shop.tenant, `${label} cashier`, [storeId]);
  const headers = deviceHeaders(till, await sessionAt(test, till, cashier));
  await shop.manager.call("PUT", `/stores/${storeId}/holidays/2027-04-09`, { name: `${label} holiday` });
  const listId = await make(shop.manager, "/pos/price-lists", { name: label, priority: 10, storeIds: [storeId] });
  const priceRowId = await addRow(shop.manager, listId, goods.skuId, 100);
  const groupId = test.deps.newId<"OrderGroup">();
  await post("/terminal/order-groups", { id: groupId, name: `${label} table` }, headers);
  const orderId = await openOrder(headers, `F${label.toUpperCase()}-00001`, groupId);
  const shiftId = test.deps.newId<"Shift">();
  await post("/terminal/shifts", { id: shiftId, openingFloat: 0 }, headers);
  const customerId = await make(shop.manager, "/parties", { kind: "person", name: `${label} guest`, customer: true });
  return { goods, cashier, listId, priceRowId, groupId, orderId, shiftId, customerId };
};

describe("what a terminal's copy never holds", () => {
  it("has nothing of another store of the tenant, and nothing of another tenant", async () => {
    const own = await openShop();
    const other = await openShop();
    const annex = await addStore(test, own.tenant);
    const there = await fill(own, annex, "annex");
    const theirs = await fill(other, other.tenant.storeId, "rival");

    const body = JSON.stringify((await download(own.till)).body);
    const otherStore = [there.cashier, there.listId, there.priceRowId, there.groupId, there.orderId, there.shiftId];
    for (const id of [...otherStore, "annex holiday"]) expect(body).not.toContain(id);
    const otherTenant = [
      ...Object.values(theirs.goods),
      theirs.cashier,
      theirs.listId,
      theirs.priceRowId,
      theirs.groupId,
      theirs.orderId,
      theirs.shiftId,
      theirs.customerId,
      other.tenant.storeId,
    ];
    for (const id of [...otherTenant, "rival holiday"]) expect(body).not.toContain(id);
    expect(body).toContain(there.customerId);
  });
});

describe("who may download the copy", () => {
  it("refuses a revoked terminal", async () => {
    const shop = await openShop();
    expect((await download(shop.till)).status).toBe(200);
    await shop.manager.call("PATCH", `/terminals/${shop.till.id}`, { status: "revoked" });
    expect(await download(shop.till)).toMatchObject({
      status: 401,
      body: { data: null, error: { code: "UNAUTHORIZED" } },
    });
  });

  it("refuses a tenant with the POS off", async () => {
    const shop = await openShop();
    await test.query(sql`update tenant_modules set enabled = false where tenant_id = ${shop.tenant.tenantId}`);
    expect(await download(shop.till)).toMatchObject({ status: 403, body: { error: { code: "MODULE_OFF" } } });
  });
});
