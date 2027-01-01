import { PassportSchema, TerminalCopySchema } from "@repo/contracts";
import { setRoundState, withTenant } from "@repo/db";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { z } from "zod";

import { openTestApp, type TestApp } from "./harness.ts";
import { type Business, newBusiness, newTill, refused, sent } from "./sync-harness.ts";
import { send } from "./terminal-harness.ts";

let test: TestApp;
let acme: Business;

beforeAll(async () => {
  test = await openTestApp();
  acme = await newBusiness(test, "Acme", ["pos", "golf"]);
});

afterAll(async () => {
  await test.close();
});

// -----
// A till with one player, and passports opened for them.
// -----
const desk = async (business: Business) => {
  const till = await newTill(test, business);
  const playerId = till.id();
  const added = till.command("customer.add", { body: { partyId: playerId, name: "Pat Player" } });
  expect(await till.sync(added)).toEqual([sent(added)]);
  let count = 0;
  const passport = async () => {
    count += 1;
    const id = till.id();
    const number = `${till.terminal.code}-${String(count).padStart(5, "0")}`;
    const passportNumber = `270115-${till.terminal.code}-${String(count).padStart(3, "0")}`;
    const body = {
      id,
      number,
      playerId,
      passportNumber,
      paperSerial: `${till.terminal.code}-${count}`,
      bagDropId: null,
    };
    const command = till.command("golf.open_passport", { body });
    expect(await till.sync(command)).toEqual([sent(command)]);
    return { id, passportNumber };
  };
  const tag = (orderId: string, bagTag: string) => till.command("golf.set_bag_tag", { orderId, body: { bagTag } });
  const put = async (orderId: string, bagTag: string) =>
    send(test, "PUT", `/terminal/golf/passports/${orderId}/bag-tag`, { bagTag }, await till.signedInHeaders());
  return { till, passport, tag, put };
};

describe("the bag tag of a passport", () => {
  it("is the order's external ID, typed after the passport is opened, and can be corrected", async () => {
    const { till, passport, tag, put } = await desk(acme);
    const { id } = await passport();
    const command = tag(id, " 11 ");
    expect(await till.sync(command)).toEqual([sent(command)]);
    expect(await till.read(id)).toMatchObject({ externalId: "11" });
    const answer = await put(id, "12");
    expect(answer.status).toBe(200);
    expect(z.object({ data: PassportSchema }).parse(answer.body).data.orderId).toBe(id);
    expect(await till.read(id)).toMatchObject({ externalId: "12" });
  });

  it("is refused while another passport holds it, naming that passport", async () => {
    const [one, other] = [await desk(acme), await desk(acme)];
    const holder = await one.passport();
    await one.till.sync(one.tag(holder.id, "BT-20"));
    const late = await other.passport();
    const queued = other.tag(late.id, "bt-20");
    expect(await other.till.sync(queued)).toEqual([refused(queued, "BAG_TAG_TAKEN")]);
    expect(await other.put(late.id, "BT-20")).toMatchObject({
      status: 409,
      body: { error: { code: "BAG_TAG_TAKEN", message: `Passport ${holder.passportNumber} already has this bag tag` } },
    });
  });
});

describe("a paid passport whose round has not ended", () => {
  // -----
  // A passport with a bag tag and one line, paid for.
  // -----
  const paid = async (bagTag: string) => {
    const till = await desk(acme);
    const passport = await till.passport();
    const { sync, openShift, line, sale, id } = till.till;
    const shiftId = id();
    const commands = [
      till.tag(passport.id, bagTag),
      openShift(shiftId),
      line(passport.id),
      sale(shiftId, passport.id, 1000),
    ];
    expect(await sync(...commands)).toEqual(commands.map((command) => sent(command)));
    return { ...till, ...passport };
  };
  const endRound = (orderId: string) =>
    withTenant(test.db, { tenantId: acme.tenant.tenantId, storeIds: null, staffId: null, terminalId: null }, (tx) =>
      setRoundState(tx, acme.tenant.tenantId, orderId, "finished"),
    );

  it("keeps its bag tag, against a passport and an ordinary order, until the round ends", async () => {
    const holder = await paid("BT-30");
    const other = await desk(acme);
    const late = await other.passport();
    const queued = other.tag(late.id, "bt-30");
    expect(await other.till.sync(queued)).toEqual([refused(queued, "BAG_TAG_TAKEN")]);
    const number = `${other.till.terminal.code}-09000`;
    const order = other.till.openOrder(other.till.id(), {}, { number, externalId: "BT-30" });
    expect(await other.till.sync(order)).toEqual([refused(order, "EXTERNAL_ID_TAKEN")]);
    await endRound(holder.id);
    const again = other.tag(late.id, "BT-30");
    expect(await other.till.sync(again)).toEqual([sent(again)]);
  });

  it("takes a bag tag typed after it was paid", async () => {
    const holder = await paid("BT-33");
    const command = holder.tag(holder.id, "BT-34");
    expect(await holder.till.sync(command)).toEqual([sent(command)]);
    expect(await holder.till.read(holder.id)).toMatchObject({ status: "paid", externalId: "BT-34" });
  });

  it("takes added items on a linked order", async () => {
    const { till, id } = await paid("BT-31");
    const late = till.line(id);
    expect(await till.sync(late)).toEqual([sent(late, ["LINKED_ORDER"])]);
  });

  it("stays in the terminal copy with its lines and what was paid, until the round ends", async () => {
    const { till, id, passportNumber } = await paid("BT-32");
    const copy = async () => {
      const answer = await send(test, "GET", "/terminal/copy", undefined, till.headers);
      return z.object({ data: TerminalCopySchema }).parse(answer.body).data;
    };
    const before = await copy();
    expect(before.openOrders.map((order) => order.id)).not.toContain(id);
    expect(before.golf?.passports).toContainEqual(expect.objectContaining({ orderId: id, number: passportNumber }));
    expect(before.golf?.closedOrders).toContainEqual(
      expect.objectContaining({ id, status: "paid", externalId: "BT-32", total: 1000, paid: 1000 }),
    );
    await endRound(id);
    const after = await copy();
    expect(after.golf?.passports.map((passport) => passport.orderId)).not.toContain(id);
    expect(after.golf?.closedOrders.map((order) => order.id)).not.toContain(id);
  });
});
