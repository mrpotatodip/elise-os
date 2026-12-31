import { StoreOutletsSchema } from "@repo/contracts";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { z } from "zod";

import { openTestApp, type TestApp } from "./harness.ts";
import { addStore, addTerminal, type Manager, NOT_FOUND, signedIn, type Tenant } from "./terminal-harness.ts";

const AnswerSchema = z.object({ data: StoreOutletsSchema });

let test: TestApp;
let tenants = 0;

beforeAll(async () => {
  test = await openTestApp();
});

afterAll(async () => {
  await test.close();
});

const business = async (modules: Parameters<TestApp["addTenant"]>[2] = ["pos", "golf"]) => {
  tenants += 1;
  const email = `golf${tenants}@example.com`;
  const tenant: Tenant = await test.addTenant(`Golf ${tenants}`, email, modules);
  const manager: Manager = await signedIn(test, tenant, email);
  const read = async (storeId: string = tenant.storeId) =>
    AnswerSchema.parse((await manager.call("GET", `/golf/outlets?storeId=${storeId}`)).body).data;
  const add = (name: string, id: string = test.deps.newId<"Command">(), storeId: string = tenant.storeId) =>
    manager.call("POST", "/golf/outlets", { id, storeId, name });
  const assign = (terminalId: string, outletId: string | null) =>
    manager.call("PUT", `/golf/outlets/terminals/${terminalId}`, { outletId });
  return { tenant, manager, read, add, assign };
};

describe("outlet setup", () => {
  it("adds outlets to a store and puts each of its terminals in at most one", async () => {
    const { tenant, manager, read, add, assign } = await business();
    const first = await addTerminal(manager, tenant.storeId, "TH1");
    const second = await addTerminal(manager, tenant.storeId, "LG1");
    const [teeHouse, lounge] = [test.deps.newId<"Command">(), test.deps.newId<"Command">()];
    expect(await add("Tee house", teeHouse)).toMatchObject({ status: 201 });
    expect(await add("Tee house", teeHouse)).toMatchObject({ status: 201 });
    expect(await add("Lounge", lounge)).toMatchObject({ status: 201 });
    expect(await assign(first.id, teeHouse)).toMatchObject({ status: 200 });
    expect(await assign(second.id, teeHouse)).toMatchObject({ status: 200 });
    expect(await assign(second.id, lounge)).toMatchObject({ status: 200 });
    expect(await read()).toEqual({
      outlets: [
        { id: lounge, name: "Lounge" },
        { id: teeHouse, name: "Tee house" },
      ],
      terminals: [
        { id: second.id, code: "LG1", outletId: lounge },
        { id: first.id, code: "TH1", outletId: teeHouse },
      ],
    });
    expect(await assign(first.id, null)).toMatchObject({ status: 200 });
    expect((await read()).terminals.map((terminal) => terminal.outletId)).toEqual([lounge, null]);
  });

  it("leaves a revoked terminal out, and refuses a name the store has, whatever its case", async () => {
    const { tenant, manager, read, add } = await business();
    const gone = await addTerminal(manager, tenant.storeId, "TH1");
    await manager.call("PATCH", `/terminals/${gone.id}`, { status: "revoked" });
    expect(await add("Tee house")).toMatchObject({ status: 201 });
    expect(await add("tee house")).toMatchObject({ status: 409, body: { error: { code: "OUTLET_NAME_TAKEN" } } });
    expect((await read()).terminals).toEqual([]);
  });

  it("keeps an outlet's terminals to its own store", async () => {
    const { tenant, manager, add, assign } = await business();
    const annex = await addStore(test, tenant);
    const elsewhere = await addTerminal(manager, annex, "AX1");
    const outletId = test.deps.newId<"Command">();
    await add("Tee house", outletId);
    expect(await assign(elsewhere.id, outletId)).toMatchObject({
      status: 422,
      body: { error: { code: "OUTLET_OTHER_STORE" } },
    });
  });

  it("finds no store, outlet or terminal of another tenant", async () => {
    const [ours, theirs] = [await business(), await business()];
    const terminal = await addTerminal(ours.manager, ours.tenant.storeId, "TH1");
    const outletId = test.deps.newId<"Command">();
    await ours.add("Tee house", outletId);
    const theirTerminal = await addTerminal(theirs.manager, theirs.tenant.storeId, "TH1");
    expect(await theirs.manager.call("GET", `/golf/outlets?storeId=${ours.tenant.storeId}`)).toEqual(NOT_FOUND);
    expect(await theirs.add("Theirs", test.deps.newId<"Command">(), ours.tenant.storeId)).toEqual(NOT_FOUND);
    expect(await theirs.assign(terminal.id, null)).toEqual(NOT_FOUND);
    expect(await theirs.assign(theirTerminal.id, outletId)).toEqual(NOT_FOUND);
    expect((await theirs.read()).outlets).toEqual([]);
  });

  it("is for staff who may manage terminals, while the golf module is on", async () => {
    const { tenant, manager } = await business();
    const path = `/golf/outlets?storeId=${tenant.storeId}`;
    await test.query(sql`update access_roles set permissions = '{}' where tenant_id = ${tenant.tenantId}`);
    expect(await manager.call("GET", path)).toMatchObject({ status: 403, body: { error: { code: "FORBIDDEN" } } });
    const shop = await business(["pos"]);
    expect(await shop.manager.call("GET", `/golf/outlets?storeId=${shop.tenant.storeId}`)).toMatchObject({
      status: 403,
      body: { error: { code: "MODULE_OFF" } },
    });
  });
});
