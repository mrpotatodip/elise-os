import { parseInstant } from "@repo/core";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { createTenant } from "../create-tenant.ts";
import { DB_MODULES, type DbModule } from "../module-wiring.ts";
import { staffAccess } from "../modules.ts";
import { accessRoles, auditLog, posChannels, posPriceLists, tenantModules } from "../schema/index.ts";
import { switchModuleOn } from "../switch-module.ts";
import { newTenant } from "./new-tenant.ts";
import { idFor } from "./seed.ts";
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
  },
});

describe("switchModuleOn", () => {
  it("turns the module on and gives the named role its permissions beside the ones it has", async () => {
    const tenant = await tenantWith(1, ["pos"]);
    const before = await accessOf(tenant);
    await switchModuleOn(test.db, { ...tenant, module: "golf", role: "Manager" });
    const after = await accessOf(tenant);
    expect(after.modules).toEqual(["golf", "pos"]);
    expect(after.permissions).toEqual([...before.permissions, "caddie.manage", "round.mark"]);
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
