import { PassportSchema, SyncActionListSchema, TerminalCopySchema } from "@repo/contracts";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { z } from "zod";

import { openTestApp, type TestApp } from "./harness.ts";
import { type Business, newBusiness, newTill, refused, sent } from "./sync-harness.ts";
import { NOT_FOUND, send } from "./terminal-harness.ts";

const PassportAnswerSchema = z.object({ data: PassportSchema });
const CopyAnswerSchema = z.object({ data: TerminalCopySchema });
const ActionsAnswerSchema = z.object({ data: SyncActionListSchema });

let test: TestApp;
let acme: Business;
let globex: Business;
let plain: Business;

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
// A till of the business with one customer added at it, and passports opened
// for that player.
// -----
const desk = async (business: Business) => {
  const till = await newTill(test, business);
  const playerId = till.id();
  const added = till.command("customer.add", { body: { partyId: playerId, name: "Pat Player" } });
  expect(await till.sync(added)).toEqual([sent(added)]);
  let count = 0;
  const passport = (paperSerial: string, over: Record<string, string | number | null> = {}) => {
    count += 1;
    return {
      id: till.id(),
      number: `${till.terminal.code}-${String(count).padStart(5, "0")}`,
      playerId,
      passportNumber: `270115-${till.terminal.code}-${String(count).padStart(3, "0")}`,
      paperSerial,
      bagDropId: null,
      ...over,
    };
  };
  const open = (body: ReturnType<typeof passport>) => till.command("golf.open_passport", { body });
  const get = async (orderId: string) =>
    send(test, "GET", `/terminal/golf/passports/${orderId}`, undefined, await till.signedInHeaders());
  const post = async (body: ReturnType<typeof passport>) =>
    send(test, "POST", "/terminal/golf/passports", body, await till.signedInHeaders());
  const copy = async () =>
    CopyAnswerSchema.parse((await send(test, "GET", "/terminal/copy", undefined, till.headers)).body).data;
  return { till, playerId, passport, open, get, post, copy };
};

describe("opening a passport", () => {
  it("makes an order of the passport type for one player, with its round checked in", async () => {
    const { till, playerId, passport, open, get } = await desk(acme);
    const body = passport("A-0001", { holes: 18, cartNumber: "7", teeTime: 390 });
    const command = open(body);
    expect(await till.sync(command)).toEqual([sent(command)]);
    expect(await till.sync(command)).toEqual([sent(command)]);
    expect(await till.read(body.id)).toMatchObject({
      type: "golf.passport",
      customerId: playerId,
      number: body.number,
    });
    expect(PassportAnswerSchema.parse((await get(body.id)).body).data).toEqual({
      orderId: body.id,
      number: body.passportNumber,
      paperSerial: "A-0001",
      playerId,
      round: {
        state: "checked_in",
        holes: 18,
        cartNumber: "7",
        teeTime: 390,
        caddieId: null,
        holesPlayed: null,
        rating: null,
      },
      lockerKey: null,
      roundLines: [],
      bag: "none",
    });
  });

  it("works online too, and answers the passport", async () => {
    const { passport, post } = await desk(acme);
    const body = passport("A-0002");
    expect(await post(body)).toMatchObject({
      status: 201,
      body: { data: { orderId: body.id, round: { state: "checked_in", holes: null } } },
    });
  });

  it("refuses a paper serial used before, whatever its case, and leaves no order behind", async () => {
    const one = await desk(acme);
    const other = await desk(acme);
    const first = one.open(one.passport("B-0001"));
    expect(await one.till.sync(first)).toEqual([sent(first)]);
    const body = other.passport("b-0001");
    const again = other.open(body);
    expect(await other.till.sync(again)).toEqual([refused(again, "PAPER_SERIAL_TAKEN")]);
    expect(await other.get(body.id)).toEqual(NOT_FOUND);
    const order = await send(test, "GET", `/terminal/orders/${body.id}`, undefined, await other.till.signedInHeaders());
    expect(order).toEqual(NOT_FOUND);
    expect(await other.post(other.passport("B-0001"))).toMatchObject({
      status: 409,
      body: { error: { code: "PAPER_SERIAL_TAKEN" } },
    });
    const actions = await acme.manager.call("GET", `/pos/stores/${acme.tenant.storeId}/sync-actions`);
    expect(ActionsAnswerSchema.parse(actions.body).data).toContainEqual(
      expect.objectContaining({ commandId: again.commandId, type: "golf.open_passport", code: "PAPER_SERIAL_TAKEN" }),
    );
  });

  it("refuses a passport number that is not the terminal's own", async () => {
    const { till, passport, open } = await desk(acme);
    const command = open(passport("C-0001", { passportNumber: "270115-ZZ9-001" }));
    expect(await till.sync(command)).toEqual([refused(command, "PASSPORT_NUMBER_WRONG_TERMINAL")]);
  });

  it("never turns an order that is already open into a passport", async () => {
    const { till, passport, open } = await desk(acme);
    const body = passport("D-0001");
    const order = till.command("order.open", { body: { id: body.id, number: body.number } });
    const command = open(body);
    expect(await till.sync(order, command)).toEqual([sent(order), refused(command, "ORDER_ID_TAKEN")]);
  });

  it("puts the passports of open orders in the terminal copy", async () => {
    const { till, passport, open, copy } = await desk(globex);
    const body = passport("E-0001");
    const empty = {
      passports: [],
      caddies: [],
      members: [],
      bags: [],
      closedOrders: [],
      lostKeySkuId: null,
      feeSkuIds: [],
      feeSkus: [],
    };
    expect((await copy()).golf).toEqual(empty);
    await till.sync(open(body));
    expect((await copy()).golf?.passports).toEqual([
      expect.objectContaining({ orderId: body.id, number: body.passportNumber, paperSerial: "E-0001" }),
    ]);
  });
});

describe("another tenant", () => {
  it("finds no passport of this one, opens none for its players and may use the same serial", async () => {
    const [ours, theirs] = [await desk(acme), await desk(globex)];
    const body = ours.passport("F-0001");
    await ours.till.sync(ours.open(body));
    expect(await theirs.get(body.id)).toEqual(NOT_FOUND);
    expect(await theirs.post(theirs.passport("F-0002", { playerId: ours.playerId }))).toEqual(NOT_FOUND);
    const same = theirs.open(theirs.passport("F-0001"));
    expect(await theirs.till.sync(same)).toEqual([sent(same)]);
  });
});

describe("a tenant without the golf module", () => {
  it("has its passport routes and actions refused, and no golf part in its copy", async () => {
    const { till, passport, open, get, post, copy } = await desk(plain);
    const off = { status: 403, body: { error: { code: "MODULE_OFF" } } };
    const body = passport("G-0001");
    expect(await post(body)).toMatchObject(off);
    expect(await get(body.id)).toMatchObject(off);
    const command = open(body);
    expect(await till.sync(command)).toEqual([refused(command, "MODULE_OFF")]);
    expect((await copy()).golf).toBeNull();
  });
});
