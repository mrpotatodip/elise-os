import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { openTestApp, type TestApp } from "./harness.ts";
import { AT, newBusiness, newTill } from "./sync-harness.ts";

// -----
// The dashboard's list of refused and flagged actions: names for people and
// terminals, and what was already resolved.
// -----
describe("the refused actions of a store", () => {
  let test: TestApp;

  beforeAll(async () => {
    test = await openTestApp();
  });

  afterAll(async () => {
    await test.close();
  });

  it("name who signed each and on which terminal", async () => {
    const business = await newBusiness(test, "Coda");
    const till = await newTill(test, business);
    const lost = till.line(till.id());
    const nobody = till.openOrder(till.id(), { staffId: till.id() });
    await till.sync(lost, nobody);
    const path = `/pos/stores/${business.tenant.storeId}/sync-actions`;

    expect(await business.manager.call("GET", path)).toMatchObject({
      status: 200,
      body: {
        data: expect.arrayContaining([
          expect.objectContaining({
            commandId: lost.commandId,
            staffName: "Cora",
            terminalCode: till.terminal.code,
            resolution: null,
          }),
          expect.objectContaining({ commandId: nobody.commandId, staffName: null }),
        ]),
      },
    });
  });

  it("show a resolved one with its note, who resolved it and when", async () => {
    const business = await newBusiness(test, "Dune");
    const till = await newTill(test, business);
    const [lost, waiting] = [till.line(till.id()), till.line(till.id())];
    await till.sync(lost, waiting);
    const { manager, tenant } = business;
    await manager.call("PATCH", `/pos/sync-actions/${lost.commandId}`, { status: "resolved", note: "Sold again" });
    const path = `/pos/stores/${tenant.storeId}/sync-actions`;

    expect(await manager.call("GET", `${path}?status=resolved`)).toMatchObject({
      status: 200,
      body: {
        data: [
          {
            commandId: lost.commandId,
            resolution: { note: "Sold again", resolvedByName: "Manager", resolvedAt: AT },
          },
        ],
      },
    });
    expect(await manager.call("GET", path)).toMatchObject({ body: { data: [{ commandId: waiting.commandId }] } });
    expect(await manager.call("GET", `${path}?status=all`)).toMatchObject({ status: 400 });
  });
});
