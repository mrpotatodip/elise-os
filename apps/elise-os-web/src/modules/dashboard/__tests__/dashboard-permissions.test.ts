import { GOLF_PERMISSIONS } from "@repo/golf";
import { describe, expect, it } from "vitest";

import { offeredPermissions, permissionLabel } from "../utils/dashboard-permissions.ts";

describe("permissions the role editor offers", () => {
  it("offers golf permissions, in words, only while golf is on", () => {
    expect(offeredPermissions(["pos", "golf"])).toEqual(expect.arrayContaining([...GOLF_PERMISSIONS]));
    for (const permission of GOLF_PERMISSIONS) {
      expect(permissionLabel(permission)).not.toBe(permission);
      expect(offeredPermissions(["pos"])).not.toContain(permission);
    }
  });
});
