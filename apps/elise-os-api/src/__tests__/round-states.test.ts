import { PassportSchema, TerminalCopySchema } from "@repo/contracts";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { z } from "zod";

import { openTestApp, type TestApp } from "./harness.ts";
import { type Business, newBusiness, newTill, refused, sent } from "./sync-harness.ts";
import { NOT_FOUND, send } from "./terminal-harness.ts";

const PassportAnswerSchema = z.object({ data: PassportSchema });

let test: TestApp;
let acme: Business;
let globex: Business;

beforeAll(async () => {
  test = await openTestApp();
  acme = await newBusiness(test, "Acme", ["pos", "golf"]);
  globex = await newBusiness(test, "Globex", ["pos", "golf"]);
});

afterAll(async () => {
  await test.close();
});

let numbers = 0;

// -----
// A till of the business with one player, and passports opened for them, with a
// caddie unless asked for none.
// -----
const desk = async (business: Business) => {
  const till = await newTill(test, business);
  numbers += 1;
  const added = await business.manager.call("POST", "/golf/caddies", { name: "Cai", number: `R${numbers}` });
  const caddieId = z.object({ data: z.object({ id: z.uuid() }) }).parse(added.body).data.id;
  const playerId = till.id();
  const player = till.command("customer.add", { body: { partyId: playerId, name: "Pat Player" } });
  expect(await till.sync(player)).toEqual([sent(player)]);
  let count = 0;
  const passport = async (caddie: string | null = caddieId) => {
    count += 1;
    const id = till.id();
    const number = `${till.terminal.code}-${String(count).padStart(5, "0")}`;
    const passportNumber = `270115-${till.terminal.code}-${String(count).padStart(3, "0")}`;
    const paperSerial = `${till.terminal.code}-${count}`;
    const body = { id, number, playerId, passportNumber, paperSerial, caddieId: caddie, bagDropId: null };
    const command = till.command("golf.open_passport", { body });
    expect(await till.sync(command)).toEqual([sent(command)]);
    return id;
  };
  type Body = Record<string, z.core.util.JSONType>;
  const mark = (orderId: string, body: Body) => till.command("golf.set_round", { orderId, body });
  const rate = (orderId: string, rating: string) => till.command("golf.set_rating", { orderId, body: { rating } });
  const cartOf = (orderId: string, cartNumber: string | null) =>
    till.command("golf.set_cart", { orderId, body: { cartNumber } });
  const call = async (method: string, path: string, body?: Body) =>
    send(test, method, `/terminal/golf/passports/${path}`, body, await till.signedInHeaders());
  const round = async (orderId: string) => PassportAnswerSchema.parse((await call("GET", orderId)).body).data.round;
  const copy = async () => {
    const answer = await send(test, "GET", "/terminal/copy", undefined, till.headers);
    return z.object({ data: TerminalCopySchema }).parse(answer.body).data;
  };
  return { till, caddieId, passport, mark, rate, cartOf, call, round, copy };
};

const conflict = (code: string) => ({ status: 409, body: { error: { code } } });

describe("the state of a round", () => {
  it("moves from checked in to started to finished, offline", async () => {
    const { till, passport, mark, round } = await desk(acme);
    const id = await passport();
    const start = mark(id, { state: "started" });
    expect(await till.sync(start)).toEqual([sent(start)]);
    expect(await till.sync(start)).toEqual([sent(start)]);
    expect(await round(id)).toMatchObject({ state: "started" });
    const finish = mark(id, { state: "finished" });
    expect(await till.sync(finish)).toEqual([sent(finish)]);
    expect(await round(id)).toMatchObject({ state: "finished", holesPlayed: null });
  });

  it("is marked online too, and marking it again changes nothing", async () => {
    const { passport, call } = await desk(acme);
    const id = await passport();
    const started = { status: 200, body: { data: { round: { state: "started" } } } };
    expect(await call("PUT", `${id}/round`, { state: "started" })).toMatchObject(started);
    expect(await call("PUT", `${id}/round`, { state: "started" })).toMatchObject(started);
  });

  it("takes only the allowed moves", async () => {
    const { till, passport, mark, call, round } = await desk(acme);
    const id = await passport();
    expect(await call("PUT", `${id}/round`, { state: "finished" })).toMatchObject(conflict("ROUND_MOVE"));
    const early = mark(id, { state: "partial", holesPlayed: 4 });
    expect(await till.sync(early)).toEqual([refused(early, "ROUND_MOVE")]);
    expect(await call("PUT", `${id}/round`, { state: "cancelled" })).toMatchObject({ status: 200 });
    expect(await call("PUT", `${id}/round`, { state: "started" })).toMatchObject(conflict("ROUND_MOVE"));
    expect(await round(id)).toMatchObject({ state: "cancelled" });
  });

  it("cannot be started with no caddie", async () => {
    const { till, passport, mark, call } = await desk(acme);
    const id = await passport(null);
    expect(await call("PUT", `${id}/round`, { state: "started" })).toMatchObject(conflict("CADDIE_REQUIRED"));
    const start = mark(id, { state: "started" });
    expect(await till.sync(start)).toEqual([refused(start, "CADDIE_REQUIRED")]);
    expect(await call("PUT", `${id}/round`, { state: "cancelled" })).toMatchObject({ status: 200 });
  });

  it("records the holes played when partial", async () => {
    const { passport, call, round } = await desk(acme);
    const id = await passport();
    await call("PUT", `${id}/round`, { state: "started" });
    expect(await call("PUT", `${id}/round`, { state: "partial" })).toMatchObject({ status: 400 });
    expect(await call("PUT", `${id}/round`, { state: "partial", holesPlayed: 0 })).toMatchObject({ status: 400 });
    expect(await call("PUT", `${id}/round`, { state: "partial", holesPlayed: 7 })).toMatchObject({ status: 200 });
    expect(await round(id)).toMatchObject({ state: "partial", holesPlayed: 7 });
  });

  it("does not block payment while unmarked", async () => {
    const { till, passport } = await desk(acme);
    const id = await passport();
    const shiftId = till.id();
    const commands = [till.openShift(shiftId), till.line(id), till.sale(shiftId, id, 1000)];
    expect(await till.sync(...commands)).toEqual(commands.map((command) => sent(command)));
    expect(await till.read(id)).toMatchObject({ status: "paid" });
  });

  it("gives the bag tag back when it ends", async () => {
    const { till, passport, mark } = await desk(acme);
    const [first, second] = [await passport(), await passport()];
    const tag = (orderId: string) => till.command("golf.set_bag_tag", { orderId, body: { bagTag: "R-1" } });
    const shiftId = till.id();
    const paid = [tag(first), till.openShift(shiftId), till.line(first), till.sale(shiftId, first, 1000)];
    expect(await till.sync(...paid)).toEqual(paid.map((command) => sent(command)));
    const taken = tag(second);
    expect(await till.sync(taken)).toEqual([refused(taken, "BAG_TAG_TAKEN")]);
    const cancel = mark(first, { state: "cancelled" });
    const again = tag(second);
    expect(await till.sync(cancel, again)).toEqual([sent(cancel), sent(again)]);
  });

  it("can still be ended on a voided passport, which the terminal copy keeps until then", async () => {
    const { till, passport, mark, call, copy } = await desk(acme);
    const id = await passport();
    const other = await passport();
    const tag = (orderId: string) => till.command("golf.set_bag_tag", { orderId, body: { bagTag: "R-2" } });
    const first = tag(id);
    const voided = till.command("order.void", { orderId: id, body: { version: 1, reason: "Guest left" } });
    expect(await till.sync(first, voided)).toEqual([sent(first), sent(voided)]);
    expect((await copy()).golf?.closedOrders).toContainEqual(expect.objectContaining({ id, status: "void" }));
    const taken = tag(other);
    expect(await till.sync(taken)).toEqual([refused(taken, "BAG_TAG_TAKEN")]);
    const cancel = mark(id, { state: "cancelled" });
    const again = tag(other);
    expect(await till.sync(cancel, again)).toEqual([sent(cancel), sent(again)]);
    expect((await copy()).golf?.closedOrders.map((order) => order.id)).not.toContain(id);
    expect(await call("GET", id)).toMatchObject({ status: 200 });
  });

  it("needs the round permission", async () => {
    const other = await newBusiness(test, "Initech", ["pos", "golf"]);
    const { till, passport, mark, rate, call } = await desk(other);
    const id = await passport();
    await test.query(sql`
      update access_roles set permissions = array_remove(permissions, 'round.mark')
      where tenant_id = ${other.tenant.tenantId}`);
    const refusal = { status: 403, body: { error: { code: "FORBIDDEN" } } };
    expect(await call("PUT", `${id}/round`, { state: "started" })).toMatchObject(refusal);
    expect(await call("PUT", `${id}/rating`, { rating: "good" })).toMatchObject(refusal);
    const commands = [mark(id, { state: "started" }), rate(id, "good")];
    expect(await till.sync(...commands)).toEqual(commands.map((command) => refused(command, "FORBIDDEN")));
  });

  it("is never another tenant's", async () => {
    const ours = await desk(acme);
    const id = await ours.passport();
    const theirs = await desk(globex);
    expect(await theirs.call("PUT", `${id}/round`, { state: "started" })).toEqual(NOT_FOUND);
    expect(await theirs.call("PUT", `${id}/rating`, { rating: "good" })).toEqual(NOT_FOUND);
  });
});

describe("the cart of a round", () => {
  it("is set, changed and cleared while the round is on, each in the audit log", async () => {
    const { till, passport, cartOf, call, round } = await desk(acme);
    const id = await passport();
    const first = cartOf(id, "7");
    expect(await till.sync(first)).toEqual([sent(first)]);
    expect(await call("PUT", `${id}/cart`, { cartNumber: "12" })).toMatchObject({ status: 200 });
    expect(await round(id)).toMatchObject({ cartNumber: "12" });
    const cleared = cartOf(id, null);
    expect(await till.sync(cleared)).toEqual([sent(cleared)]);
    expect(await round(id)).toMatchObject({ cartNumber: null });
    const audited = await test.query(sql`select after->>'cart_number' as cart from audit_log
      where table_name = 'golf_rounds' and action = 'update' and after->>'order_id' = ${id} order by id`);
    expect(audited).toMatchObject([{ cart: "7" }, { cart: "12" }, { cart: null }]);
  });

  it("is refused once the round is over, and needs the round permission", async () => {
    const other = await newBusiness(test, "Umbrella", ["pos", "golf"]);
    const { till, passport, mark, cartOf, call } = await desk(other);
    const [over, open] = [await passport(), await passport()];
    const cancel = mark(over, { state: "cancelled" });
    expect(await till.sync(cancel)).toEqual([sent(cancel)]);
    const late = cartOf(over, "7");
    expect(await till.sync(late)).toEqual([refused(late, "ROUND_ENDED")]);
    expect(await call("PUT", `${over}/cart`, { cartNumber: "7" })).toMatchObject(conflict("ROUND_ENDED"));
    await test.query(sql`
      update access_roles set permissions = array_remove(permissions, 'round.mark')
      where tenant_id = ${other.tenant.tenantId}`);
    const denied = cartOf(open, "7");
    expect(await till.sync(denied)).toEqual([refused(denied, "FORBIDDEN")]);
  });
});

describe("the caddie rating", () => {
  it("is optional, and recorded once the round has started", async () => {
    const { till, passport, rate, call, round } = await desk(acme);
    const id = await passport();
    expect(await call("PUT", `${id}/rating`, { rating: "good" })).toMatchObject(conflict("ROUND_NOT_PLAYED"));
    await call("PUT", `${id}/round`, { state: "started" });
    await call("PUT", `${id}/round`, { state: "finished" });
    expect(await round(id)).toMatchObject({ rating: null });
    expect(await call("PUT", `${id}/rating`, { rating: "superb" })).toMatchObject({ status: 400 });
    const rated = rate(id, "excellent");
    expect(await till.sync(rated)).toEqual([sent(rated)]);
    expect(await round(id)).toMatchObject({ rating: "excellent" });
    expect(await call("PUT", `${id}/rating`, { rating: "fair" })).toMatchObject({
      status: 200,
      body: { data: { round: { rating: "fair" } } },
    });
  });
});
