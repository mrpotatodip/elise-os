import { parseInstant } from "@repo/core";
import { eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { createTenant } from "../create-tenant.ts";
import type { Tx } from "../database.ts";
import { DB_MODULES } from "../module-wiring.ts";
import {
  platformAccounts,
  platformLogins,
  posChannels,
  posPriceLists,
  posSettings,
  tenantModules,
  tenants,
  tenantStoreHolidays,
  tenantStores,
} from "../schema/index.ts";
import { listTenderTypes } from "../tender-types.ts";
import { withStaffTenant, withTenant } from "../with-tenant.ts";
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

describe("createTenant", () => {
  it("makes a tenant and one store with its timezone and cut-off, and no holiday", async () => {
    const { tenantId, store } = newTenant(3);
    await createTenant(test.db, newTenant(3));
    await test.asApp();
    const seen = await withTenant(
      test.db,
      { tenantId, storeIds: null, staffId: null, terminalId: null },
      async (tx) => ({
        tenants: await tx.select({ id: tenants.id, name: tenants.name, currency: tenants.currency }).from(tenants),
        stores: await tx.select().from(tenantStores),
        holidays: await tx.select().from(tenantStoreHolidays),
      }),
    );
    await test.asOwner();
    expect(seen).toEqual({
      tenants: [{ id: tenantId, name: "Harbour Shop", currency: "PHP" }],
      stores: [
        { tenantId, id: store.id, name: "Main", timezone: "Asia/Manila", dayCutoffMinutes: 240, archived: false },
      ],
      holidays: [],
    });
  });

  it("makes the first manager: a login, and active staff of every store with the core permissions", async () => {
    const { tenantId } = newTenant(5);
    const { loginId } = await createTenant(test.db, newTenant(5));
    const seen: object[] = [];
    await withStaffTenant(test.db, { tenantId, loginId, at: parseInstant(0) }, async (_tx, staff) => {
      seen.push(staff);
    });
    const logins = await test.db.select({ email: platformLogins.email }).from(platformLogins);
    expect(logins).toContainEqual({ email: "owner-5@example.com" });
    expect(seen).toEqual([
      {
        tenantId,
        staffId: idFor(5, 2),
        storeIds: null,
        permissions: ["customer.manage", "party.view_ids", "staff.manage", "store.manage", "terminal.manage"],
      },
    ]);
  });

  it("reuses the login of an email it knows, and leaves its password alone", async () => {
    const first = await createTenant(test.db, newTenant(6));
    const second = newTenant(7);
    const again = await createTenant(test.db, {
      ...second,
      manager: { ...second.manager, login: { ...second.manager.login, email: "owner-6@example.com" } },
    });
    const accounts = await test.db.execute(
      sql`select password from ${platformAccounts} where user_id = ${first.loginId}`,
    );
    expect(again.loginId).toBe(first.loginId);
    expect(accounts.rows).toEqual([{ password: "hash-6" }]);
  });

  it("turns on the modules it is given, and no other", async () => {
    const { tenantId } = newTenant(8);
    await createTenant(test.db, { ...newTenant(8), modules: ["pos"] });
    const modules = await withTenant(test.db, { tenantId, storeIds: null, staffId: null, terminalId: null }, (tx) =>
      tx.select({ module: tenantModules.module }).from(tenantModules),
    );
    expect(modules).toEqual([{ module: "pos" }]);
  });

  it("gives a tenant with the POS a cash tender that opens the drawer and gives change", async () => {
    const { tenantId, pos } = newTenant(13);
    await createTenant(test.db, { ...newTenant(13), modules: ["pos"] });
    const tenders = await withTenant(test.db, { tenantId, storeIds: null, staffId: null, terminalId: null }, (tx) =>
      listTenderTypes(tx, tenantId),
    );
    expect(tenders).toEqual([
      {
        id: pos.cashTenderTypeId,
        key: "cash",
        name: "Cash",
        kind: "cash",
        opensDrawer: true,
        needsReference: false,
        givesChange: true,
        takesTips: true,
      },
    ]);
  });

  it("sets up and grants only the modules it turns on, including an injected one", async () => {
    await test.allowAnyModule();
    const ran: string[] = [];
    const modules = {
      ...DB_MODULES,
      fake: {
        manifest: {
          name: "fake",
          needs: ["pos"],
          permissions: ["tee.book"],
          labels: { "tee.book": "Book a tee time" },
        },
        setup: async (_tx: Tx, tenantId: string) => {
          ran.push(tenantId);
        },
        unfinished: () => Promise.resolve([]),
      },
    };
    const created = async (serial: number, on: string[]) => {
      const { tenantId } = newTenant(serial);
      const { loginId } = await createTenant(test.db, { ...newTenant(serial), modules: on }, modules);
      const permissions: string[] = [];
      await withStaffTenant(test.db, { tenantId, loginId, at: parseInstant(0) }, async (_tx, staff) => {
        permissions.push(...staff.permissions);
      });
      return permissions;
    };

    expect(await created(9, ["pos", "fake"])).toContain("tee.book");
    expect(await created(12, ["pos"])).not.toContain("tee.book");
    expect(ran).toEqual([newTenant(9).tenantId]);
  });

  it("refuses a set that lacks a needed module, names it and writes nothing", async () => {
    const { tenantId } = newTenant(10);
    await expect(createTenant(test.db, { ...newTenant(10), modules: ["golf"] })).rejects.toThrow(
      "golf needs pos, which is not listed",
    );
    const written = await test.db.select({ id: tenants.id }).from(tenants).where(eq(tenants.id, tenantId));
    expect(written).toEqual([]);
  });

  it("makes no price list, channel or POS settings for a tenant without the POS", async () => {
    const { tenantId } = newTenant(11);
    await createTenant(test.db, newTenant(11));
    await test.asApp();
    const seen = await withTenant(
      test.db,
      { tenantId, storeIds: null, staffId: null, terminalId: null },
      async (tx) => ({
        priceLists: await tx.select({ id: posPriceLists.id }).from(posPriceLists),
        channels: await tx.select({ id: posChannels.id }).from(posChannels),
        settings: await tx.select().from(posSettings),
      }),
    );
    await test.asOwner();
    expect(seen).toEqual({ priceLists: [], channels: [], settings: [] });
  });

  it("is refused on an elise_app connection", async () => {
    await test.db.execute(sql`set session authorization elise_app`);
    const refused = await createTenant(test.db, newTenant(4)).then(
      () => "created",
      (error: Error) => (error.cause instanceof Error ? error.cause.message : error.message),
    );
    await test.db.execute(sql`reset session authorization`);
    expect(refused).toBe('permission denied to set role "elise_platform"');
  });
});
