import { PassportSchema, TerminalCopySchema } from "@repo/contracts";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { z } from "zod";

import { openTestApp, type TestApp } from "./harness.ts";
import { type Business, make, newBusiness, newTill, refused, sent } from "./sync-harness.ts";
import { NOT_FOUND, send } from "./terminal-harness.ts";

const PassportAnswerSchema = z.object({ data: PassportSchema });
const CopyAnswerSchema = z.object({ data: TerminalCopySchema });

const LOST_KEY_PRICE = 500;

let test: TestApp;
let acme: Business;
let globex: Business;
let plain: Business;

const lostKeySku = async (business: Business) => {
  const { manager, taxClassId, listId } = business;
  const categoryId = await make(manager, "/pos/categories", { name: "Charges" });
  const productId = await make(manager, "/pos/products", { categoryId, name: "Lost key" });
  const skuId = await make(manager, `/pos/products/${productId}/skus`, { code: "LOST-KEY", taxClassId });
  const price = { skuId, price: LOST_KEY_PRICE, effectiveFrom: "2026-01-01" };
  const priceRowId = await make(manager, `/pos/price-lists/${listId}/price-rows`, price);
  return { skuId, priceRowId };
};

const setChargeType = (business: Business, skuId: string, chargeType: "lost_key" | null) =>
  business.manager.call("PATCH", `/golf/skus/${skuId}`, { chargeType });

beforeAll(async () => {
  test = await openTestApp();
  acme = await newBusiness(test, "Acme", ["pos", "golf"]);
  globex = await newBusiness(test, "Globex", ["pos", "golf"]);
  plain = await newBusiness(test, "Plain");
});

afterAll(async () => {
  await test.close();
});

// -----
// A till with a shift open and one passport on it, with one 1000 line.
// -----
const checkedIn = async (business: Business, paperSerial: string) => {
  const till = await newTill(test, business);
  const playerId = till.id();
  const orderId = till.id();
  const shiftId = till.id();
  const passport = {
    id: orderId,
    number: `${till.terminal.code}-00001`,
    playerId,
    passportNumber: `270115-${till.terminal.code}-001`,
    paperSerial,
    bagDropId: null,
  };
  const setUp = [
    till.openShift(shiftId),
    till.command("customer.add", { body: { partyId: playerId, name: "Pat Player" } }),
    till.command("golf.open_passport", { body: passport }),
    till.line(orderId),
  ];
  expect(await till.sync(...setUp)).toEqual(setUp.map((command) => sent(command)));

  const loanId = till.id();
  const lend = (id = loanId, keyNumber = "12") =>
    till.command("golf.lend_locker_key", { orderId, body: { id, keyNumber } });
  const giveBack = (id = loanId) => till.command("golf.return_locker_key", { orderId, loanId: id });
  const lose = (sku: { skuId: string; priceRowId: string }, id = loanId) =>
    till.command("golf.lose_locker_key", {
      orderId,
      loanId: id,
      body: {
        id: till.id(),
        skuId: sku.skuId,
        priceDataVersion: 1_000_000,
        standardPrice: LOST_KEY_PRICE,
        unitPrice: LOST_KEY_PRICE,
        priceRowId: sku.priceRowId,
      },
    });
  const passportNow = async () => {
    const path = `/terminal/golf/passports/${orderId}`;
    const answer = await send(test, "GET", path, undefined, await till.signedInHeaders());
    return PassportAnswerSchema.parse(answer.body).data;
  };
  const call = async (method: "POST" | "PATCH", path: string, body: Record<string, string | number>) =>
    send(test, method, path, body, await till.signedInHeaders());
  const keys = `/terminal/golf/passports/${orderId}/locker-keys`;
  const pay = async (amount: number) => {
    const { version } = await till.read(orderId);
    const allocations = [{ orderId, kind: "charge", amount, version }];
    const body = { id: till.id(), kind: "sale", tenderTypeId: business.cash, amount, allocations };
    return send(test, "POST", "/terminal/payments", body, await till.signedInHeaders());
  };
  const copy = async () =>
    CopyAnswerSchema.parse((await send(test, "GET", "/terminal/copy", undefined, till.headers)).body).data;
  return { till, orderId, shiftId, loanId, lend, giveBack, lose, passportNow, call, keys, pay, copy };
};

const KEY_OUT = { status: 409, body: { error: { code: "LOCKER_KEY_OUT", message: expect.stringContaining("12") } } };

describe("a locker key", () => {
  it("stops the order being paid while it is out, online and from the queue", async () => {
    const desk = await checkedIn(acme, "A-0001");
    const lend = desk.lend();
    expect(await desk.till.sync(lend)).toEqual([sent(lend)]);
    expect((await desk.passportNow()).lockerKey).toEqual({ id: desk.loanId, number: "12", status: "out" });
    expect((await desk.copy()).golf?.passports.find((each) => each.orderId === desk.orderId)?.lockerKey).toMatchObject({
      status: "out",
    });
    expect(await desk.pay(1000)).toMatchObject(KEY_OUT);

    const queued = desk.till.sale(desk.shiftId, desk.orderId, 1000);
    expect(await desk.till.sync(queued)).toEqual([sent(queued, ["LOCKER_KEY_OUT", "PAYMENT_UNALLOCATED"])]);
    expect(await desk.till.read(desk.orderId)).toMatchObject({ status: "open" });
  });

  it("no longer blocks once it is returned", async () => {
    const desk = await checkedIn(acme, "A-0002");
    const [lend, back] = [desk.lend(), desk.giveBack()];
    expect(await desk.till.sync(lend, back)).toEqual([sent(lend), sent(back)]);
    expect((await desk.passportNow()).lockerKey).toMatchObject({ status: "returned" });
    expect(await desk.pay(1000)).toMatchObject({ status: 201 });
  });

  it("lent after early payment stops the passport's linked order being paid", async () => {
    const desk = await checkedIn(acme, "A-0005");
    expect(await desk.pay(1000)).toMatchObject({ status: 201 });
    const [lend, later] = [desk.lend(), desk.till.line(desk.orderId)];
    expect(await desk.till.sync(lend, later)).toEqual([sent(lend), sent(later, ["LINKED_ORDER"])]);
    const linked = (await desk.copy()).openOrders.find((order) => order.linkedOrderId === desk.orderId);
    if (linked === undefined) throw new Error("No linked order");

    const allocations = [{ orderId: linked.id, kind: "charge", amount: 1000, version: linked.version }];
    const body = { id: desk.till.id(), kind: "sale", tenderTypeId: acme.cash, amount: 1000, allocations };
    const headers = await desk.till.signedInHeaders();
    expect(await send(test, "POST", "/terminal/payments", body, headers)).toMatchObject(KEY_OUT);
    const queued = desk.till.sale(desk.shiftId, linked.id, 1000);
    expect(await desk.till.sync(queued)).toEqual([sent(queued, ["LOCKER_KEY_OUT", "PAYMENT_UNALLOCATED"])]);
    expect(await desk.till.read(linked.id)).toMatchObject({ status: "open" });
  });

  it("keeps a paid passport whose round ended in the terminal copy while it is out", async () => {
    const desk = await checkedIn(acme, "A-0006");
    expect(await desk.pay(1000)).toMatchObject({ status: 201 });
    const cancel = desk.till.command("golf.set_round", { orderId: desk.orderId, body: { state: "cancelled" } });
    const lend = desk.lend();
    expect(await desk.till.sync(lend, cancel)).toEqual([sent(lend), sent(cancel)]);
    const kept = async () => {
      const { golf } = await desk.copy();
      return {
        passport: golf?.passports.some((each) => each.orderId === desk.orderId),
        order: golf?.closedOrders.some((each) => each.id === desk.orderId),
      };
    };
    expect(await kept()).toEqual({ passport: true, order: true });

    await desk.till.sync(desk.giveBack());
    expect(await kept()).toEqual({ passport: false, order: false });
  });

  it("marked lost adds the lost-key charge once, however often it is sent, and no longer blocks", async () => {
    const sku = await lostKeySku(acme);
    expect(await setChargeType(acme, sku.skuId, "lost_key")).toMatchObject({ status: 200 });
    const desk = await checkedIn(acme, "A-0003");
    expect((await desk.copy()).golf?.lostKeySkuId).toBe(sku.skuId);
    const [lend, lost, again] = [desk.lend(), desk.lose(sku), desk.lose(sku)];
    expect(await desk.till.sync(lend, lost)).toEqual([sent(lend), sent(lost)]);
    expect(await desk.till.sync(lost, again)).toEqual([sent(lost), sent(again)]);
    const order = await desk.till.read(desk.orderId);
    expect(order.total).toBe(1500);
    expect(order.lines.filter((line) => line.skuId === sku.skuId)).toHaveLength(1);
    expect((await desk.passportNow()).lockerKey).toMatchObject({ status: "lost" });
    expect(await desk.pay(1500)).toMatchObject({ status: 201 });
  });

  it("is lent, returned and marked lost online too, one at a time", async () => {
    const sku = await lostKeySku(globex);
    const desk = await checkedIn(globex, "B-0001");
    const first = { id: desk.loanId, keyNumber: "12" };
    expect(await desk.call("POST", desk.keys, first)).toMatchObject({
      status: 201,
      body: { data: { lockerKey: { number: "12", status: "out" } } },
    });
    expect(await desk.call("POST", desk.keys, first)).toMatchObject({ status: 201 });
    expect(await desk.call("POST", desk.keys, { id: desk.till.id(), keyNumber: "13" })).toMatchObject({
      status: 409,
      body: { error: { code: "LOCKER_KEY_ALREADY_OUT" } },
    });
    const loan = `${desk.keys}/${desk.loanId}`;
    const lost = { status: "lost", lineId: desk.till.id(), priceDataVersion: 1_000_000 };
    expect(await desk.call("PATCH", loan, lost)).toMatchObject({
      status: 409,
      body: { error: { code: "NO_LOST_KEY_SKU" } },
    });
    await setChargeType(globex, sku.skuId, "lost_key");
    const answer = { status: 200, body: { data: { lockerKey: { status: "lost" } } } };
    expect(await desk.call("PATCH", loan, lost)).toMatchObject(answer);
    expect(await desk.call("PATCH", loan, lost)).toMatchObject(answer);
    expect((await desk.till.read(desk.orderId)).total).toBe(1500);
    expect(await desk.call("PATCH", loan, { status: "returned" })).toMatchObject({
      status: 409,
      body: { error: { code: "LOCKER_KEY_LOST" } },
    });
    const second = desk.till.id();
    expect(await desk.call("POST", desk.keys, { id: second, keyNumber: "13" })).toMatchObject({ status: 201 });
    expect(await desk.call("PATCH", `${desk.keys}/${second}`, { status: "returned" })).toMatchObject({
      status: 200,
      body: { data: { lockerKey: { number: "13", status: "returned" } } },
    });
  });

  it("is refused when already returned and then marked lost", async () => {
    const sku = await lostKeySku(await newBusiness(test, "Initech", ["pos", "golf"]));
    const desk = await checkedIn(acme, "A-0004");
    const [lend, back, lost] = [desk.lend(), desk.giveBack(), desk.lose(sku)];
    expect(await desk.till.sync(lend, back, lost)).toEqual([
      sent(lend),
      sent(back),
      refused(lost, "LOCKER_KEY_RETURNED"),
    ]);
  });
});

describe("the lost-key SKU", () => {
  it("is one SKU of the tenant at a time", async () => {
    const business = await newBusiness(test, "Umbrella", ["pos", "golf"]);
    const sku = await lostKeySku(business);
    await setChargeType(business, business.skuId, "lost_key");
    await setChargeType(business, sku.skuId, "lost_key");
    const desk = await checkedIn(business, "C-0001");
    expect((await desk.copy()).golf?.lostKeySkuId).toBe(sku.skuId);
    await setChargeType(business, sku.skuId, null);
    expect((await desk.copy()).golf?.lostKeySkuId).toBeNull();
  });
});

describe("another tenant's locker keys", () => {
  it("are not found, nor is its SKU", async () => {
    const ours = await checkedIn(acme, "D-0001");
    await ours.till.sync(ours.lend());
    const theirs = await checkedIn(globex, "D-0001");
    const lend = { id: theirs.till.id(), keyNumber: "1" };
    expect(await theirs.call("POST", ours.keys, lend)).toEqual(NOT_FOUND);
    expect(await theirs.call("PATCH", `${ours.keys}/${ours.loanId}`, { status: "returned" })).toEqual(NOT_FOUND);
    expect(await theirs.call("PATCH", `${theirs.keys}/${ours.loanId}`, { status: "returned" })).toEqual(NOT_FOUND);
    const queued = theirs.till.command("golf.return_locker_key", { orderId: ours.orderId, loanId: ours.loanId });
    expect(await theirs.till.sync(queued)).toEqual([refused(queued, "NOT_FOUND")]);
    expect(await setChargeType(globex, acme.skuId, "lost_key")).toEqual(NOT_FOUND);
  });
});

describe("locker keys without the golf module", () => {
  it("are refused", async () => {
    const off = { status: 403, body: { error: { code: "MODULE_OFF" } } };
    const till = await newTill(test, plain);
    const keys = `/terminal/golf/passports/${till.id()}/locker-keys`;
    const body = { id: till.id(), keyNumber: "1" };
    expect(await send(test, "POST", keys, body, await till.signedInHeaders())).toMatchObject(off);
    expect(await setChargeType(plain, plain.skuId, "lost_key")).toMatchObject(off);
  });
});
