import { schema, switchModuleOff } from "@repo/db";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { openTestApp } from "./harness.ts";
import { signedIn } from "./terminal-harness.ts";

let test: Awaited<ReturnType<typeof openTestApp>>;

beforeAll(async () => {
  test = await openTestApp();
});

afterAll(async () => {
  await test.close();
});

describe("a module switched off", () => {
  it("has its routes refused with MODULE_OFF, and its data is still stored", async () => {
    const tenant = await test.addTenant("Club", "desk@example.com", ["pos", "golf"]);
    const { tenantId } = tenant;
    const manager = await signedIn(test, tenant, "desk@example.com");
    const caddies = () => manager.call("GET", "/golf/caddies");
    await manager.call("POST", "/golf/caddies", { name: "Ben Cruz", number: "7" });
    expect(await caddies()).toMatchObject({ status: 200 });

    await switchModuleOff(test.db, { tenantId, module: "golf" });

    expect(await caddies()).toMatchObject({ status: 403, body: { error: { code: "MODULE_OFF" } } });
    const kept = await test.asOwner(() =>
      test.db.select().from(schema.golfCaddies).where(eq(schema.golfCaddies.tenantId, tenantId)),
    );
    expect(kept).toEqual([expect.objectContaining({ number: "7" })]);
  });
});
