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

  it("offers, in words, what the module list declares for the modules that are on", () => {
    const list = [{ name: "spa", needs: [], permissions: ["spa.book"], labels: { "spa.book": "Book a treatment" } }];
    expect(offeredPermissions(["spa"], list)).toContain("spa.book");
    expect(offeredPermissions([], list)).not.toContain("spa.book");
    expect(permissionLabel("spa.book", list)).toBe("Book a treatment");
  });
});
