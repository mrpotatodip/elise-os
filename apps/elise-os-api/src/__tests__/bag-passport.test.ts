import { TerminalCopySchema } from "@repo/contracts";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { z } from "zod";

import { openTestApp, type TestApp } from "./harness.ts";
import { type Business, newBusiness, newTill, refused, sent } from "./sync-harness.ts";
import { addStore, send } from "./terminal-harness.ts";

const CopyAnswerSchema = z.object({ data: TerminalCopySchema });

let test: TestApp;
let acme: Business;

beforeAll(async () => {
  test = await openTestApp();
  acme = await newBusiness(test, "Acme", ["pos", "golf"]);
});

afterAll(async () => {
  await test.close();
});

const desk = async () => {
  const till = await newTill(test, acme);
  const playerId = till.id();
  const added = till.command("customer.add", { body: { partyId: playerId, name: "Pat" } });
  expect(await till.sync(added)).toEqual([sent(added)]);
  let count = 0;
  const passport = (bag: { bagDropId?: string | null }) => {
    count += 1;
    const padded = String(count).padStart(3, "0");
    const body = {
      id: till.id(),
      number: `${till.terminal.code}-00${padded}`,
      playerId,
      passportNumber: `270115-${till.terminal.code}-${padded}`,
      paperSerial: `${till.terminal.code}-${padded}`,
      ...bag,
    };
    return { body, command: till.command("golf.open_passport", { body }) };
  };
  const drop = async (bagTag: string) => {
    const id = till.id();
    const command = till.command("golf.drop_bag", { body: { id, bagTag, clubs: 14 } });
    expect(await till.sync(command)).toEqual([sent(command)]);
    return id;
  };
  const copy = async () => {
    const answer = await send(test, "GET", "/terminal/copy", undefined, till.headers);
    return CopyAnswerSchema.parse(answer.body).data;
  };
  const release = (bagDropId: string, clubs = 14) => till.command("golf.release_bag", { bagDropId, body: { clubs } });
  return { till, passport, drop, release, copy };
};

const releaseOf = async (id: string) =>
  test.query(sql`select released_by, released_clubs, passport_order_id from golf_bag_drops where id = ${id}`);

describe("a passport opened from a bag drop", () => {
  it("takes the bag's tag, and no other passport takes the bag", async () => {
    const { till, passport, drop, copy } = await desk();
    const bagDropId = await drop("31");
    const first = passport({ bagDropId });
    const second = passport({ bagDropId });
    expect(await till.sync(first.command, second.command)).toEqual([
      sent(first.command),
      refused(second.command, "BAG_DROP_TAKEN"),
    ]);
    const seen = await copy();
    expect(seen.golf?.bags).toEqual([expect.objectContaining({ id: bagDropId, passportOrderId: first.body.id })]);
    expect(seen.openOrders).toEqual([expect.objectContaining({ id: first.body.id, externalId: "31" })]);
  });

  it("needs a bag or no bag said, and a bag of its own store", async () => {
    const { till, passport } = await desk();
    const theirs = till.id();
    const annex = await addStore(test, acme.tenant);
    await test.query(sql`insert into golf_bag_drops (tenant_id, id, store_id, bag_tag, clubs, taken_by, taken_at)
      values (${acme.tenant.tenantId}, ${theirs}, ${annex}, '41', 14, ${acme.cashier}, now())`);
    const silent = passport({});
    const foreign = passport({ bagDropId: theirs });
    const without = passport({ bagDropId: null });
    expect(await till.sync(silent.command, foreign.command, without.command)).toEqual([
      refused(silent.command, "BAG_REQUIRED"),
      refused(foreign.command, "NOT_FOUND"),
      sent(without.command),
    ]);
  });
});

describe("a bag released", () => {
  it("only once its passport and linked orders are paid, and frees the tag only then", async () => {
    const { till, passport, drop, release, copy } = await desk();
    const shiftId = till.id();
    const bagDropId = await drop("51");
    const mine = passport({ bagDropId });
    const other = passport({ bagDropId: null });
    const setUp = [till.openShift(shiftId), mine.command, other.command, till.line(mine.body.id)];
    expect(await till.sync(...setUp)).toEqual(setUp.map((command) => sent(command)));

    const early = release(bagDropId, 13);
    const ended = till.command("golf.set_round", { orderId: mine.body.id, body: { state: "cancelled" } });
    const tag = () => till.command("golf.set_bag_tag", { orderId: other.body.id, body: { bagTag: "51" } });
    const held = tag();
    expect(await till.sync(early, ended, held)).toEqual([
      refused(early, "BAG_UNPAID"),
      expect.anything(),
      refused(held, "BAG_TAG_TAKEN"),
    ]);

    const line = till.line(mine.body.id);
    expect(await till.sync(line)).toEqual([sent(line)]);
    const [order] = (await copy()).openOrders.filter((each) => each.id === mine.body.id);
    const owed = order?.total ?? 0;
    const paid = till.sale(shiftId, mine.body.id, owed);
    expect(await till.sync(paid)).toEqual([sent(paid)]);

    const late = till.line(mine.body.id);
    expect(await till.sync(late)).toEqual([sent(late, ["LINKED_ORDER"])]);
    const linked = (await copy()).openOrders.find((each) => each.linkedOrderId === mine.body.id);
    const stillOwed = release(bagDropId, 13);
    expect(await till.sync(stillOwed)).toEqual([refused(stillOwed, "BAG_UNPAID")]);
    const settled = till.sale(shiftId, linked?.id ?? "", linked?.total ?? 0);
    expect(await till.sync(settled)).toEqual([sent(settled)]);

    const gone = release(bagDropId, 13);
    const again = release(bagDropId, 12);
    const free = tag();
    expect(await till.sync(gone, again, free)).toEqual([sent(gone), refused(again, "BAG_RELEASED"), sent(free)]);
    expect(await releaseOf(bagDropId)).toEqual([
      { released_by: acme.cashier, released_clubs: 13, passport_order_id: mine.body.id },
    ]);
    expect((await copy()).golf?.bags.map((bag) => bag.id)).not.toContain(bagDropId);
  });

  it("with no passport, or for the passport tagged with its tag", async () => {
    const { till, passport, drop, release } = await desk();
    const [alone, typed] = [await drop("61"), await drop("62")];
    const without = passport({ bagDropId: null });
    const tagged = till.command("golf.set_bag_tag", { orderId: without.body.id, body: { bagTag: "62" } });
    const owing = [without.command, tagged, till.line(without.body.id)];
    expect(await till.sync(...owing)).toEqual(owing.map((command) => sent(command)));

    const [first, second] = [release(alone), release(typed)];
    expect(await till.sync(first, second)).toEqual([sent(first), refused(second, "BAG_UNPAID")]);
    expect(await releaseOf(alone)).toEqual([
      { released_by: acme.cashier, released_clubs: 14, passport_order_id: null },
    ]);
  });
});
