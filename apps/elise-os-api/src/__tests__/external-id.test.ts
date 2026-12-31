import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { openTestApp, type TestApp } from "./harness.ts";
import { type Business, newBusiness, newTill, refused, sent } from "./sync-harness.ts";
import { send } from "./terminal-harness.ts";

let test: TestApp;
let acme: Business;

beforeAll(async () => {
  test = await openTestApp();
  acme = await newBusiness(test, "Acme");
});

afterAll(async () => {
  await test.close();
});

describe("an order's external ID", () => {
  it("is kept as typed, and is null on an order without one", async () => {
    const till = await newTill(test, acme);
    const [tagged, first, second] = [till.id(), till.id(), till.id()];
    const commands = [
      till.openOrder(tagged, {}, { externalId: " BT-12 " }),
      till.openOrder(first),
      till.openOrder(second),
    ];
    expect(await till.sync(...commands)).toEqual(commands.map((command) => sent(command)));
    expect(await till.read(tagged)).toMatchObject({ externalId: "BT-12" });
    expect(await till.read(first)).toMatchObject({ externalId: null });
    expect(await till.read(second)).toMatchObject({ externalId: null });
  });

  it("is on one open order of the tenant at a time, whatever its letter case", async () => {
    const [one, other] = [await newTill(test, acme), await newTill(test, acme)];
    const holder = one.openOrder(one.id(), {}, { externalId: "BT-20" });
    expect(await one.sync(holder)).toEqual([sent(holder)]);
    const queued = other.openOrder(other.id(), {}, { externalId: "bt-20" });
    expect(await other.sync(queued)).toEqual([refused(queued, "EXTERNAL_ID_TAKEN")]);
    const body = { id: other.id(), number: `${other.terminal.code}-00009`, externalId: "BT-20" };
    const online = await send(test, "POST", "/terminal/orders", body, await other.signedInHeaders());
    expect(online).toMatchObject({ status: 409, body: { error: { code: "EXTERNAL_ID_TAKEN" } } });
  });

  it.each(["paid", "void"])("can be used again once the order holding it is %s", async (end) => {
    const till = await newTill(test, acme);
    const [orderId, shiftId] = [till.id(), till.id()];
    const externalId = `BT-${end}`;
    const open = till.openOrder(orderId, {}, { externalId });
    const close =
      end === "paid"
        ? [till.openShift(shiftId), till.line(orderId), till.sale(shiftId, orderId, 1000, {})]
        : [till.command("order.void", { orderId, body: { version: 1, reason: "Left" } })];
    const again = till.openOrder(till.id(), {}, { externalId });
    const commands = [open, ...close, again];
    expect(await till.sync(...commands)).toEqual(commands.map((command) => sent(command)));
  });

  it("stays off a linked order, so a late line never fails on an ID already used again", async () => {
    const till = await newTill(test, acme);
    const [orderId, shiftId, lineId] = [till.id(), till.id(), till.id()];
    const externalId = "BT-40";
    const before = [
      till.openShift(shiftId),
      till.openOrder(orderId, {}, { externalId }),
      till.line(orderId),
      till.sale(shiftId, orderId, 1000),
      till.openOrder(till.id(), {}, { externalId }),
    ];
    expect(await till.sync(...before)).toEqual(before.map((command) => sent(command)));
    const late = till.line(orderId, { id: lineId });
    expect(await till.sync(late)).toEqual([sent(late, ["LINKED_ORDER"])]);
    const copy = await send(test, "GET", "/terminal/copy", undefined, till.headers);
    expect(copy).toMatchObject({
      body: {
        data: { openOrders: expect.arrayContaining([expect.objectContaining({ externalId: null, total: 1000 })]) },
      },
    });
  });

  it("is free for another tenant to use", async () => {
    const globex = await newBusiness(test, "Globex");
    const [ours, theirs] = [await newTill(test, acme), await newTill(test, globex)];
    const mine = ours.openOrder(ours.id(), {}, { externalId: "BT-30" });
    expect(await ours.sync(mine)).toEqual([sent(mine)]);
    const same = theirs.openOrder(theirs.id(), {}, { externalId: "BT-30" });
    expect(await theirs.sync(same)).toEqual([sent(same)]);
  });
});
