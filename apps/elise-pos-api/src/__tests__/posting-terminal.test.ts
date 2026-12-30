import { OrderSchema } from "@repo/contracts";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { z } from "zod";

import { openTestApp, type TestApp } from "./harness.ts";
import { type Business, make, newBusiness, newTill, sent } from "./sync-harness.ts";
import { send } from "./terminal-harness.ts";

const OrderAnswerSchema = z.object({ data: OrderSchema });

let test: TestApp;
let acme: Business;

beforeAll(async () => {
  test = await openTestApp();
  acme = await newBusiness(test, "Acme");
});

afterAll(async () => {
  await test.close();
});

const terminalsOf = async (till: Awaited<ReturnType<typeof newTill>>, orderId: string) =>
  (await till.read(orderId)).lines.map((line) => line.terminalId);

describe("the terminal that added a line", () => {
  it("is recorded online and when a queued line is replayed, on another terminal's order too", async () => {
    const [desk, lounge] = [await newTill(test, acme), await newTill(test, acme)];
    const orderId = desk.id();
    const opened = desk.openOrder(orderId);
    expect(await desk.sync(opened)).toEqual([sent(opened)]);
    const body = { id: desk.id(), skuId: acme.skuId, quantity: 1, priceDataVersion: 1_000_000 };
    const headers = await desk.signedInHeaders();
    expect(await send(test, "POST", `/terminal/orders/${orderId}/lines`, body, headers)).toMatchObject({
      status: 201,
      body: { data: { terminalId: desk.terminal.id } },
    });
    const queued = lounge.line(orderId, { note: "OS-1042" });
    expect(await lounge.sync(queued)).toEqual([sent(queued)]);
    const { lines } = await desk.read(orderId);
    expect(lines.map(({ terminalId, note }) => [terminalId, note])).toEqual([
      [desk.terminal.id, null],
      [lounge.terminal.id, "OS-1042"],
    ]);
  });

  it("is recorded on bundle lines, and stays on a line split or moved from another terminal", async () => {
    const [desk, lounge] = [await newTill(test, acme), await newTill(test, acme)];
    const productId = await make(acme.manager, "/pos/products", {
      categoryId: await make(acme.manager, "/pos/categories", { name: "Sets" }),
      name: "Set",
    });
    const setId = await make(acme.manager, `/pos/products/${productId}/skus`, {
      code: "SET",
      taxClassId: acme.taxClassId,
    });
    await make(acme.manager, `/pos/price-lists/${acme.listId}/price-rows`, {
      skuId: setId,
      price: 1000,
      effectiveFrom: "2026-01-01",
    });
    const parts = { allOrNothing: false, components: [{ skuId: acme.skuId, quantity: 2, pricing: "share" }] };
    expect(await acme.manager.call("POST", `/pos/skus/${setId}/bundle`, parts)).toMatchObject({ status: 201 });

    const orderId = desk.id();
    await desk.sync(desk.openOrder(orderId));
    const headers = await lounge.signedInHeaders();
    const lineId = lounge.id();
    const sale = { id: lounge.id(), skuId: setId, quantity: 1, priceDataVersion: 1_000_000, lineIds: [lineId] };
    expect(await send(test, "POST", `/terminal/orders/${orderId}/bundles`, sale, headers)).toMatchObject({
      status: 201,
    });
    const split = { commandId: desk.id(), version: 2, newLineId: desk.id(), quantity: 1 };
    const answer = await send(
      test,
      "POST",
      `/terminal/orders/${orderId}/lines/${lineId}/splits`,
      split,
      await desk.signedInHeaders(),
    );
    expect(answer).toMatchObject({ status: 201 });
    expect(OrderAnswerSchema.parse(answer.body).data.lines.map((line) => line.terminalId)).toEqual([
      lounge.terminal.id,
      lounge.terminal.id,
    ]);
    expect(await terminalsOf(desk, orderId)).toEqual([lounge.terminal.id, lounge.terminal.id]);
  });
});
