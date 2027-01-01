import { type Order, PassportSchema, TerminalCopySchema } from "@repo/contracts";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { z } from "zod";

import { openTestApp, type TestApp } from "./harness.ts";
import { type Business, make, newBusiness, newTill, sent } from "./sync-harness.ts";
import { NOT_FOUND, send } from "./terminal-harness.ts";

const PassportAnswerSchema = z.object({ data: PassportSchema });
const CopyAnswerSchema = z.object({ data: TerminalCopySchema });

const FEE_TYPES = ["green", "cart", "users", "caddie", "insurance", "environmental"] as const;
type FeeType = (typeof FEE_TYPES)[number];

let test: TestApp;
let acme: Business;
let globex: Business;

type Sku = { readonly skuId: string; readonly priceRowId: string };

const feeSku = async (business: Business, code: string, chargeType: FeeType | "lost_key" | null): Promise<Sku> => {
  const { manager, taxClassId, listId } = business;
  const categoryId = await make(manager, "/pos/categories", { name: `Fees ${code}` });
  const productId = await make(manager, "/pos/products", { categoryId, name: code });
  const skuId = await make(manager, `/pos/products/${productId}/skus`, { code, taxClassId });
  const price = { skuId, price: 1000, effectiveFrom: "2026-01-01" };
  const priceRowId = await make(manager, `/pos/price-lists/${listId}/price-rows`, price);
  const marked = await manager.call("PATCH", `/golf/skus/${skuId}`, { chargeType });
  expect(marked).toMatchObject({ status: 200 });
  return { skuId, priceRowId };
};

beforeAll(async () => {
  test = await openTestApp();
  acme = await newBusiness(test, "Acme", ["pos", "golf"]);
  globex = await newBusiness(test, "Globex", ["pos", "golf"]);
});

afterAll(async () => {
  await test.close();
});

let serials = 0;

// -----
// A till of the business with a shift open, and passports opened on it, each for
// its own player.
// -----
const desk = async (business: Business) => {
  const till = await newTill(test, business);
  const shiftId = till.id();
  const opened = till.openShift(shiftId);
  expect(await till.sync(opened)).toEqual([sent(opened)]);
  let count = 0;
  const passport = async (over: Record<string, string | number> = {}) => {
    count += 1;
    serials += 1;
    const id = till.id();
    const playerId = till.id();
    const number = `${till.terminal.code}-${String(count).padStart(5, "0")}`;
    const passportNumber = `270115-${till.terminal.code}-${String(count).padStart(3, "0")}`;
    const body = { id, number, playerId, passportNumber, paperSerial: `S-${serials}`, bagDropId: null, ...over };
    const commands = [
      till.command("customer.add", { body: { partyId: playerId, name: "Pat Player" } }),
      till.command("golf.open_passport", { body }),
    ];
    expect(await till.sync(...commands)).toEqual(commands.map((command) => sent(command)));
    return id;
  };
  const feeLine = (orderId: string, { skuId, priceRowId }: Sku, id = till.id()) =>
    till.line(orderId, { id, skuId, priceRowId });
  const call = async (method: string, path: string, body?: Record<string, z.core.util.JSONType>) =>
    send(test, method, `/terminal/${path}`, body, await till.signedInHeaders());
  const read = async (orderId: string) =>
    PassportAnswerSchema.parse((await call("GET", `golf/passports/${orderId}`)).body).data;
  const copy = () => copyOf(till);
  return { till, shiftId, passport, feeLine, call, read, copy };
};

const copyOf = async (till: { readonly headers: Record<string, string> }) => {
  const answer = await send(test, "GET", "/terminal/copy", undefined, till.headers);
  return CopyAnswerSchema.parse(answer.body).data;
};

const roundLine = (lineId: string, chargeType: FeeType) => ({ lineId, chargeType });

describe("the fee lines of a round", () => {
  it("are the lines that sell a golf fee, sold offline or online", async () => {
    const { till, passport, feeLine, call, read, copy } = await desk(acme);
    const green = await feeSku(acme, "G1", "green");
    const caddie = await feeSku(acme, "C1", "caddie");
    const lostKey = await feeSku(acme, "L1", "lost_key");
    const id = await passport();
    const [greenLine, caddieLine] = [till.id(), till.id()];
    const commands = [feeLine(id, green, greenLine), till.line(id), feeLine(id, lostKey)];
    expect(await till.sync(...commands)).toEqual(commands.map((command) => sent(command)));
    const body = { id: caddieLine, skuId: caddie.skuId, quantity: 1, priceDataVersion: 1_000_000 };
    expect(await call("POST", `orders/${id}/lines`, body)).toMatchObject({ status: 201 });
    const expected = [roundLine(greenLine, "green"), roundLine(caddieLine, "caddie")];
    expect((await read(id)).roundLines).toEqual(expected);
    const { golf } = await copy();
    expect(golf?.passports.find((each) => each.orderId === id)?.roundLines).toEqual(expected);
    expect(golf?.feeSkuIds).toContain(green.skuId);
    expect(golf?.feeSkuIds).not.toContain(lostKey.skuId);
    expect(golf?.feeSkus).toEqual(
      expect.arrayContaining([
        { skuId: green.skuId, chargeType: "green" },
        { skuId: caddie.skuId, chargeType: "caddie" },
      ]),
    );
    expect(golf?.feeSkus.map((fee) => fee.skuId)).not.toContain(lostKey.skuId);
    // -----
    // A SKU marked again later does not change what an earlier line was sold as.
    // -----
    await acme.manager.call("PATCH", `/golf/skus/${green.skuId}`, { chargeType: "cart" });
    expect((await read(id)).roundLines).toEqual(expected);
  });

  it("stay on the round when the line is split or moved to another order", async () => {
    const { till, passport, read } = await desk(acme);
    const cart = await feeSku(acme, "T1", "cart");
    const [mine, theirs] = [await passport(), await passport()];
    const [lineId, newLineId] = [till.id(), till.id()];
    const added = till.line(mine, { id: lineId, skuId: cart.skuId, priceRowId: cart.priceRowId, quantity: 2 });
    const split = till.command("order.split_line", {
      orderId: mine,
      lineId,
      body: { newLineId, version: 2, quantity: 1 },
    });
    const move = till.command("order.move_line", {
      orderId: mine,
      lineId: newLineId,
      body: { toOrderId: theirs, version: 3 },
    });
    expect(await till.sync(added, split, move)).toEqual([added, split, move].map((command) => sent(command)));
    const expected = [roundLine(lineId, "cart"), roundLine(newLineId, "cart")];
    expect((await read(mine)).roundLines).toEqual(expected);
    expect((await read(theirs)).roundLines).toEqual([]);
  });

  it("leave the terminal copy once void", async () => {
    const { till, passport, feeLine, copy } = await desk(acme);
    const green = await feeSku(acme, "G6", "green");
    const id = await passport();
    const [kept, wrong] = [till.id(), till.id()];
    const added = [feeLine(id, green, kept), feeLine(id, green, wrong)];
    const voided = till.command("order.void_line", {
      orderId: id,
      lineId: wrong,
      body: { version: 3, reason: "Wrong" },
    });
    expect(await till.sync(...added, voided)).toEqual([...added, voided].map((command) => sent(command)));
    const { golf } = await copy();
    expect(golf?.passports.find((each) => each.orderId === id)?.roundLines).toEqual([roundLine(kept, "green")]);
  });

  it("include the fees of a bundle", async () => {
    const { till, passport, read } = await desk(acme);
    const green = await feeSku(acme, "G2", "green");
    const pack = await feeSku(acme, "PACK", null);
    const component = { skuId: green.skuId, quantity: 1, pricing: "share" };
    const made = await acme.manager.call("POST", `/pos/skus/${pack.skuId}/bundle`, { components: [component] });
    expect(made).toMatchObject({ status: 201 });
    const id = await passport();
    const lineId = till.id();
    const lines = [
      {
        id: lineId,
        skuId: green.skuId,
        quantity: 1,
        standardPrice: 1000,
        unitPrice: 1000,
        priceRowId: green.priceRowId,
        pricing: "share",
        net: 1000,
      },
    ];
    const body = { id: till.id(), skuId: pack.skuId, quantity: 1, priceDataVersion: 1_000_000, lines };
    const sold = till.command("order.sell_bundle", { orderId: id, body });
    expect(await till.sync(sold)).toMatchObject([{ outcome: "sent" }]);
    expect((await read(id)).roundLines).toEqual([roundLine(lineId, "green")]);
  });
});

describe("an extension of a round", () => {
  it("adds its lines on a linked order, updates the holes and changes no paid line", async () => {
    const { till, shiftId, passport, feeLine, read } = await desk(acme);
    const nine = await feeSku(acme, "G9", "green");
    const extension = await feeSku(acme, "G9X", "green");
    const id = await passport({ holes: 9 });
    const [paidLine, extensionLine] = [till.id(), till.id()];
    const paid = [feeLine(id, nine, paidLine), till.sale(shiftId, id, 1000)];
    expect(await till.sync(...paid)).toEqual(paid.map((command) => sent(command)));
    const before = await till.read(id);

    const sold = feeLine(id, extension, extensionLine);
    const extend = till.command("golf.extend_round", { orderId: id, body: { holes: 18 } });
    expect(await till.sync(sold, extend, extend)).toEqual([sent(sold, ["LINKED_ORDER"]), sent(extend), sent(extend)]);
    const after = await read(id);
    expect(after.round.holes).toBe(18);
    expect(after.roundLines).toEqual([roundLine(paidLine, "green"), roundLine(extensionLine, "green")]);
    expect(await till.read(id)).toEqual(before);
  });

  it("is made online too, only to more holes and only while the round is on", async () => {
    const { passport, call, read } = await desk(acme);
    const id = await passport({ holes: 18 });
    const extend = (holes: number) => call("PUT", `golf/passports/${id}/holes`, { holes });
    expect(await extend(9)).toMatchObject({ status: 409, body: { error: { code: "HOLES_NOT_MORE" } } });
    expect(await extend(20)).toMatchObject({ status: 400 });
    expect(await extend(27)).toMatchObject({ status: 200, body: { data: { round: { holes: 27 } } } });
    await call("PUT", `golf/passports/${id}/round`, { state: "cancelled" });
    expect(await extend(36)).toMatchObject({ status: 409, body: { error: { code: "ROUND_ENDED" } } });
    expect((await read(id)).round.holes).toBe(27);
    const theirs = await desk(globex);
    expect(await theirs.call("PUT", `golf/passports/${id}/holes`, { holes: 36 })).toEqual(NOT_FOUND);
  });
});

const statusOf = (order: Order) => order.lines.map(({ id, status, voidReason }) => ({ id, status, voidReason }));
const voided = (id: string) => ({ id, status: "void", voidReason: "Round cancelled" });
const active = (id: string) => ({ id, status: "active", voidReason: null });

describe("cancelling a round", () => {
  it("voids its fee lines on every unpaid order, with a reason, and keeps the other lines", async () => {
    const { till, passport, feeLine, read } = await desk(acme);
    const green = await feeSku(acme, "G3", "green");
    const [id, payer] = [await passport(), await passport()];
    const [greenLine, movedLine, ball] = [till.id(), till.id(), till.id()];
    const commands = [
      feeLine(id, green, greenLine),
      feeLine(id, green, movedLine),
      till.line(id, { id: ball }),
      till.command("order.move_line", { orderId: id, lineId: movedLine, body: { toOrderId: payer, version: 4 } }),
    ];
    expect(await till.sync(...commands)).toEqual(commands.map((command) => sent(command)));
    const cancel = till.command("golf.set_round", { orderId: id, body: { state: "cancelled" } });
    expect(await till.sync(cancel, cancel)).toEqual([sent(cancel), sent(cancel)]);
    const [own, other] = [await till.read(id), await till.read(payer)];
    expect(statusOf(own)).toEqual([voided(greenLine), active(ball)]);
    expect(statusOf(other)).toEqual([voided(movedLine)]);
    expect([own.total, own.version]).toEqual([1000, 6]);
    expect((await read(id)).roundLines).toHaveLength(2);
  });

  it("leaves a paid order as it is, and voids the unpaid linked order", async () => {
    const { till, shiftId, passport, feeLine, call } = await desk(acme);
    const green = await feeSku(acme, "G4", "green");
    const id = await passport();
    const linkedLine = till.id();
    const paid = [feeLine(id, green), till.sale(shiftId, id, 1000)];
    expect(await till.sync(...paid)).toEqual(paid.map((command) => sent(command)));
    const before = await till.read(id);
    const later = feeLine(id, green, linkedLine);
    expect(await till.sync(later)).toEqual([sent(later, ["LINKED_ORDER"])]);
    expect(await call("PUT", `golf/passports/${id}/round`, { state: "cancelled" })).toMatchObject({ status: 200 });
    expect(await till.read(id)).toEqual(before);
    const orders = (await copyOf(till)).openOrders.filter((order) => order.linkedOrderId === id);
    expect(orders.map(statusOf)).toEqual([[voided(linkedLine)]]);
  });

  it("leaves an order that money was taken for", async () => {
    const { till, shiftId, passport, feeLine, call } = await desk(acme);
    const green = await feeSku(acme, "G5", "green");
    const id = await passport();
    const lineId = till.id();
    const commands = [feeLine(id, green, lineId), till.sale(shiftId, id, 400)];
    expect(await till.sync(...commands)).toEqual(commands.map((command) => sent(command)));
    expect(await call("PUT", `golf/passports/${id}/round`, { state: "cancelled" })).toMatchObject({ status: 200 });
    expect(statusOf(await till.read(id))).toEqual([active(lineId)]);
  });
});

describe("a fee sold after its round was cancelled", () => {
  const cancelled = async () => {
    const at = await desk(acme);
    const caddie = await feeSku(acme, `LATE-${serials}`, "caddie");
    const id = await at.passport();
    const cancel = () => at.call("PUT", `golf/passports/${id}/round`, { state: "cancelled" });
    return { ...at, caddie, id, cancel };
  };

  it("joins the round and is voided at once, synced or sold online", async () => {
    const { till, feeLine, call, read, caddie, id, cancel } = await cancelled();
    expect(await cancel()).toMatchObject({ status: 200 });
    const [queued, online] = [till.id(), till.id()];
    const late = feeLine(id, caddie, queued);
    expect(await till.sync(late, late)).toEqual([sent(late), sent(late)]);
    const body = { id: online, skuId: caddie.skuId, quantity: 1, priceDataVersion: 1_000_000 };
    expect(await call("POST", `orders/${id}/lines`, body)).toMatchObject({
      status: 201,
      body: { data: { status: "void", voidReason: "Round cancelled" } },
    });
    expect(statusOf(await till.read(id))).toEqual([voided(queued), voided(online)]);
    expect((await read(id)).roundLines).toEqual([roundLine(queued, "caddie"), roundLine(online, "caddie")]);
  });

  it("leaves the paid order as it is, and is voided on the linked order", async () => {
    const { till, shiftId, feeLine, caddie, id, cancel } = await cancelled();
    const paid = [feeLine(id, caddie), till.sale(shiftId, id, 1000)];
    expect(await till.sync(...paid)).toEqual(paid.map((command) => sent(command)));
    const before = await till.read(id);
    expect(await cancel()).toMatchObject({ status: 200 });
    const lineId = till.id();
    const late = feeLine(id, caddie, lineId);
    expect(await till.sync(late)).toEqual([sent(late, ["LINKED_ORDER"])]);
    expect(await till.read(id)).toEqual(before);
    const orders = (await copyOf(till)).openOrders.filter((order) => order.linkedOrderId === id);
    expect(orders.map(statusOf)).toEqual([[voided(lineId)]]);
  });
});

describe("two players sharing a cart", () => {
  it("carry the same cart number and each pay their own cart fee", async () => {
    const { till, shiftId, passport, feeLine, read } = await desk(acme);
    const cart = await feeSku(acme, "T2", "cart");
    const [first, second] = [await passport({ cartNumber: "7" }), await passport({ cartNumber: "7" })];
    const [mine, theirs] = [till.id(), till.id()];
    const commands = [feeLine(first, cart, mine), feeLine(second, cart, theirs), till.sale(shiftId, first, 1000)];
    expect(await till.sync(...commands)).toEqual(commands.map((command) => sent(command)));
    expect([(await read(first)).round.cartNumber, (await read(second)).round.cartNumber]).toEqual(["7", "7"]);
    expect((await read(second)).roundLines).toEqual([roundLine(theirs, "cart")]);
    expect(await till.read(first)).toMatchObject({ status: "paid", total: 1000 });
    expect(await till.read(second)).toMatchObject({ status: "open", total: 1000 });
  });
});

describe("the charge type of a SKU", () => {
  it("is any golf fee, several SKUs sharing one, and is listed for its own tenant", async () => {
    const business = await newBusiness(test, "Initech", ["pos", "golf"]);
    const marked = [];
    for (const chargeType of FEE_TYPES) {
      const { skuId } = await feeSku(business, `F-${chargeType}`, chargeType);
      marked.push({ skuId, chargeType });
    }
    const { skuId } = await feeSku(business, "F-green-18", "green");
    marked.push({ skuId, chargeType: "green" });
    const list = await business.manager.call("GET", "/golf/skus");
    expect(list).toMatchObject({ status: 200 });
    expect(list.body).toEqual({ data: expect.arrayContaining(marked), error: null });
    expect(list.body).toMatchObject({ data: { length: marked.length } });

    await business.manager.call("PATCH", `/golf/skus/${skuId}`, { chargeType: null });
    expect((await business.manager.call("GET", "/golf/skus")).body).toMatchObject({ data: { length: 6 } });
    expect((await globex.manager.call("GET", "/golf/skus")).body).toMatchObject({ data: [] });
  });
});
