import { describe, expect, it } from "vitest";

import { SwitchModuleArgsSchema } from "../cli/switch-module-args.ts";

const args = { tenant: "0190f3a2-7c4e-7b1a-9c2d-000100000000", module: "golf" };

describe("the arguments of switch-module", () => {
  it("take the direction, a tenant, a module and a role", () => {
    expect(SwitchModuleArgsSchema.parse({ ...args, direction: "on", role: "Manager" })).toEqual({
      ...args,
      direction: "on",
      role: "Manager",
    });
  });

  it("take a switch off with no role", () => {
    expect(SwitchModuleArgsSchema.parse({ ...args, direction: "off" })).toEqual({ ...args, direction: "off" });
  });

  it("refuse a module or a direction they do not know", () => {
    expect(SwitchModuleArgsSchema.safeParse({ ...args, direction: "on", module: "spa" }).success).toBe(false);
    expect(SwitchModuleArgsSchema.safeParse({ ...args, direction: "up" }).success).toBe(false);
  });
});
