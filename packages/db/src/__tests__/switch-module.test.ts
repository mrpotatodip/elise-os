import { parseInstant } from "@repo/core";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { createTenant } from "../create-tenant.ts";
import { DB_MODULES, type DbModule } from "../module-wiring.ts";
import { staffAccess } from "../modules.ts";
import {
  accessRoles,
  auditLog,
  golfBagDrops,
  golfLockerKeys,
  golfPassports,
  golfRounds,
  posChannels,
  posOrders,
  posPriceLists,
  posShifts,
  tenantModules,
} from "../schema/index.ts";
import { switchModuleOff, switchModuleOn } from "../switch-module.ts";
import { newTenant } from "./new-tenant.ts";
import { idFor, seedTenant } from "./seed.ts";
import { openTestDb, type TestDb } from "./test-db.ts";

let test: TestDb;

beforeAll(async () => {
  test = await openTestDb();
});

afterAll(async () => {
  await test.close();
});

const tenantWith = async (serial: number, modules: string[]) => {
  const tenant = newTenant(serial);
  const { loginId } = await createTenant(test.db, { ...tenant, modules });
  return { tenantId: tenant.tenantId, loginId, pos: tenant.pos };
};

const accessOf = ({ tenantId, loginId }: Awaited<ReturnType<typeof tenantWith>>) =>
  staffAccess(test.db, { tenantId, loginId, at: parseInstant(0) });

const posSetupOf = async (tenantId: string) => {
  const lists = await test.db.select().from(posPriceLists).where(eq(posPriceLists.tenantId, tenantId));
  const channels = await test.db.select().from(posChannels).where(eq(posChannels.tenantId, tenantId));
  return { priceLists: lists.map((row) => row.id), channels: channels.map((row) => row.id) };
};

const auditOf = (tenantId: string) => test.db.select().from(auditLog).where(eq(auditLog.tenantId, tenantId));

const fakeWith = (setup: DbModule["setup"]) => ({
  ...DB_MODULES,
  fake: {
    manifest: { name: "fake", needs: ["pos"], permissions: ["tee.book"], labels: { "tee.book": "Book a tee time" } },
    setup,
    unfinished: () => Promise.resolve([]),
  },
});

describe("switchModuleOn", () => {
  it("turns the module on and gives the named role its permissions beside the ones it has", async () => {
    const tenant = await tenantWith(1, ["pos"]);
    const before = await accessOf(tenant);
    await switchModuleOn(test.db, { ...tenant, module: "golf", role: "Manager" });
    const after = await accessOf(tenant);
    expect(after.modules).toEqual(["golf", "pos"]);
    expect(after.permissions).toEqual([...before.permissions, "caddie.manage", "membership.manage", "round.mark"]);
  });

  it("refuses while a needed module is off, names it and writes nothing", async () => {
    const tenant = await tenantWith(2, []);
    const before = await accessOf(tenant);
    await expect(switchModuleOn(test.db, { ...tenant, module: "golf", role: "Manager" })).rejects.toThrow(
      "Cannot switch golf on: golf needs pos, which is not listed",
    );
    expect(await accessOf(tenant)).toEqual(before);
  });

  it("refuses with no role, and an unknown role with the tenant's role names", async () => {
    const tenant = await tenantWith(3, ["pos"]);
    await test.db
      .insert(accessRoles)
      .values({ tenantId: tenant.tenantId, id: idFor<"Role">(3, 8), name: "Cashier", permissions: [] });
    const before = await accessOf(tenant);
    await expect(switchModuleOn(test.db, { ...tenant, module: "golf", role: undefined })).rejects.toThrow(
      "Cannot switch golf on: name the role that receives its permissions, one of: Cashier, Manager",
    );
    await expect(switchModuleOn(test.db, { ...tenant, module: "golf", role: "Owner" })).rejects.toThrow(
      "Cannot switch golf on: there is no role Owner, only: Cashier, Manager",
    );
    expect(await accessOf(tenant)).toEqual(before);
  });

  it("runs the module's setup when it turns it on", async () => {
    const tenant = await tenantWith(4, []);
    await switchModuleOn(test.db, { ...tenant, module: "pos", role: "Manager" });
    expect(await posSetupOf(tenant.tenantId)).toEqual({
      priceLists: [tenant.pos.standardPriceListId],
      channels: [tenant.pos.counterChannelId],
    });
  });

  it("changes nothing when the setup fails", async () => {
    await test.allowAnyModule();
    const tenant = await tenantWith(5, ["pos"]);
    const before = await accessOf(tenant);
    const modules = fakeWith(() => Promise.reject(new Error("no tee sheet")));
    await expect(switchModuleOn(test.db, { ...tenant, module: "fake", role: "Manager" }, modules)).rejects.toThrow(
      "no tee sheet",
    );
    expect(await accessOf(tenant)).toEqual(before);
  });

  it("changes nothing when it is repeated", async () => {
    const tenant = await tenantWith(6, ["pos"]);
    await switchModuleOn(test.db, { ...tenant, module: "golf", role: "Manager" });
    const written = await auditOf(tenant.tenantId);
    const access = await accessOf(tenant);
    await switchModuleOn(test.db, { ...tenant, module: "golf", role: "Manager" });
    expect(await auditOf(tenant.tenantId)).toEqual(written);
    expect(await accessOf(tenant)).toEqual(access);
  });

  it("finds the old data of a module that was off before", async () => {
    const tenant = await tenantWith(7, ["pos"]);
    await test.db.update(tenantModules).set({ enabled: false }).where(eq(tenantModules.tenantId, tenant.tenantId));
    const pos = newTenant(8).pos;
    await switchModuleOn(test.db, { ...tenant, pos, module: "pos", role: "Manager" });
    expect((await accessOf(tenant)).modules).toEqual(["pos"]);
    expect(await posSetupOf(tenant.tenantId)).toEqual({
      priceLists: [tenant.pos.standardPriceListId],
      channels: [tenant.pos.counterChannelId],
    });
  });

  it("records the switch in the tenant's audit log", async () => {
    const tenant = await tenantWith(9, ["pos"]);
    await switchModuleOn(test.db, { ...tenant, module: "golf", role: "Manager" });
    const written = await auditOf(tenant.tenantId);
    expect(written).toContainEqual(
      expect.objectContaining({
        tableName: "tenant_modules",
        action: "insert",
        after: { tenant_id: tenant.tenantId, module: "golf", enabled: true },
      }),
    );
  });

  it("leaves another tenant as it was", async () => {
    const other = await tenantWith(10, ["pos"]);
    const tenant = await tenantWith(11, ["pos"]);
    const access = await accessOf(other);
    const written = await auditOf(other.tenantId);
    await switchModuleOn(test.db, { ...tenant, module: "golf", role: "Manager" });
    expect(await accessOf(other)).toEqual(access);
    expect(await auditOf(other.tenantId)).toEqual(written);
  });

  it("refuses a tenant it does not know", async () => {
    const pos = newTenant(12).pos;
    await expect(
      switchModuleOn(test.db, { tenantId: newTenant(12).tenantId, module: "pos", role: "Manager", pos }),
    ).rejects.toThrow(`Cannot switch pos on: there is no tenant ${newTenant(12).tenantId}`);
  });
});

describe("switchModuleOff", () => {
  it("turns the module off and leaves its permissions in the roles", async () => {
    const tenant = await tenantWith(20, ["pos", "golf"]);
    const before = await accessOf(tenant);
    await switchModuleOff(test.db, { tenantId: tenant.tenantId, module: "golf" });
    expect(await accessOf(tenant)).toEqual({ ...before, modules: ["pos"] });
  });

  it("refuses while a module that is on needs it, names that module and writes nothing", async () => {
    const tenant = await tenantWith(21, ["pos", "golf"]);
    const written = await auditOf(tenant.tenantId);
    await expect(switchModuleOff(test.db, { tenantId: tenant.tenantId, module: "pos" })).rejects.toThrow(
      "Cannot switch pos off: golf needs pos, which is not listed",
    );
    expect((await accessOf(tenant)).modules).toEqual(["golf", "pos"]);
    expect(await auditOf(tenant.tenantId)).toEqual(written);
  });

  it("changes nothing when it is repeated", async () => {
    const tenant = await tenantWith(22, ["pos", "golf"]);
    await switchModuleOff(test.db, { tenantId: tenant.tenantId, module: "golf" });
    const written = await auditOf(tenant.tenantId);
    await switchModuleOff(test.db, { tenantId: tenant.tenantId, module: "golf" });
    expect(await auditOf(tenant.tenantId)).toEqual(written);
  });

  it("records the switch in the tenant's audit log and leaves another tenant as it was", async () => {
    const other = await tenantWith(23, ["pos", "golf"]);
    const tenant = await tenantWith(24, ["pos", "golf"]);
    const access = await accessOf(other);
    const written = await auditOf(other.tenantId);
    await switchModuleOff(test.db, { tenantId: tenant.tenantId, module: "golf" });
    expect(await auditOf(tenant.tenantId)).toContainEqual(
      expect.objectContaining({
        tableName: "tenant_modules",
        action: "update",
        after: { tenant_id: tenant.tenantId, module: "golf", enabled: false },
      }),
    );
    expect(await accessOf(other)).toEqual(access);
    expect(await auditOf(other.tenantId)).toEqual(written);
  });

  it("refuses POS while an order or a shift is open, and lists both", async () => {
    const { tenantId, storeId, staffId } = await seedTenant(test, 40);
    await test.db.insert(posShifts).values({
      tenantId,
      id: idFor<"Shift">(40, 90),
      storeId,
      terminalId: idFor<"Terminal">(40, 24),
      openedBy: staffId,
      openingFloat: 0,
      openedAt: new Date("2027-01-15T00:00:00Z"),
    });
    await expect(switchModuleOff(test.db, { tenantId, module: "pos" })).rejects.toThrow(
      "Cannot switch pos off: finish this first: open order FD1-00001; open shift on terminal FD1",
    );
    expect(await test.db.select().from(tenantModules).where(eq(tenantModules.tenantId, tenantId))).toEqual([
      { tenantId, module: "pos", enabled: true },
    ]);
  });

  it("refuses a module of its own wiring while it has unfinished work", async () => {
    await test.allowAnyModule();
    const tenant = await tenantWith(26, ["pos"]);
    const { fake } = fakeWith(() => Promise.resolve());
    const modules = {
      ...DB_MODULES,
      fake: { ...fake, unfinished: () => Promise.resolve(["tee time 07:00 is not played"]) },
    };
    await switchModuleOn(test.db, { ...tenant, module: "fake", role: "Manager" }, modules);
    await expect(switchModuleOff(test.db, { tenantId: tenant.tenantId, module: "fake" }, modules)).rejects.toThrow(
      "Cannot switch fake off: finish this first: tee time 07:00 is not played",
    );
  });

  it("refuses golf with its unfinished work listed, and switches it off once that is done", async () => {
    const { tenantId, staffId } = await seedTenant(test, 41);
    await test.db.insert(tenantModules).values({ tenantId, module: "golf" });
    const off = () => switchModuleOff(test.db, { tenantId, module: "golf" });
    const refused = "Cannot switch golf off: finish this first: ";
    await expect(off()).rejects.toThrow(
      new Error(
        `${refused}open passport 270114-FD1-001; round of passport 270114-FD1-001 has not ended; locker key 12 is out; bag 7 is not released`,
      ),
    );

    await test.db.update(posOrders).set({ status: "paid" }).where(eq(posOrders.tenantId, tenantId));
    await test.db.update(golfRounds).set({ state: "started" }).where(eq(golfRounds.tenantId, tenantId));
    await expect(off()).rejects.toThrow(
      new Error(
        `${refused}round of passport 270114-FD1-001 has not ended; locker key 12 is out; bag 7 is not released`,
      ),
    );

    await test.db.update(golfRounds).set({ state: "finished" }).where(eq(golfRounds.tenantId, tenantId));
    await expect(off()).rejects.toThrow(new Error(`${refused}locker key 12 is out; bag 7 is not released`));

    await test.db
      .update(golfLockerKeys)
      .set({ status: "returned", closedBy: staffId, closedAt: new Date("2027-01-14T05:00:00Z") })
      .where(eq(golfLockerKeys.tenantId, tenantId));
    await expect(off()).rejects.toThrow(new Error(`${refused}bag 7 is not released`));

    await test.db
      .update(golfBagDrops)
      .set({ releasedBy: staffId, releasedClubs: 14, releasedAt: new Date("2027-01-14T06:00:00Z") })
      .where(eq(golfBagDrops.tenantId, tenantId));
    await off();
    expect(await test.db.select().from(golfPassports).where(eq(golfPassports.tenantId, tenantId))).toHaveLength(1);
    expect(await test.db.select().from(golfRounds).where(eq(golfRounds.tenantId, tenantId))).toHaveLength(1);
    expect(await test.db.select().from(tenantModules).where(eq(tenantModules.tenantId, tenantId))).toContainEqual({
      tenantId,
      module: "golf",
      enabled: false,
    });
  });

  it("refuses a tenant and a module it does not know", async () => {
    const tenantId = newTenant(25).tenantId;
    await expect(switchModuleOff(test.db, { tenantId, module: "pos" })).rejects.toThrow(
      `Cannot switch pos off: there is no tenant ${tenantId}`,
    );
    await expect(switchModuleOff(test.db, { tenantId, module: "spa" })).rejects.toThrow("there is no module spa");
  });

  it.each(["constructor", "toString", "__proto__"])("does not know %s, which every object carries", async (module) => {
    const tenantId = newTenant(25).tenantId;
    const refused = `there is no module ${module}`;
    await expect(switchModuleOff(test.db, { tenantId, module })).rejects.toThrow(refused);
    await expect(switchModuleOn(test.db, { ...newTenant(25), module, role: "Manager" })).rejects.toThrow(refused);
  });
});
