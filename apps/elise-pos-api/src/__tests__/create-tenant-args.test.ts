import { MODULE_NAMES } from "@repo/modules";
import { describe, expect, it } from "vitest";

import { ModuleArgSchema } from "../cli/create-tenant-args.ts";

describe("the module names the tenant command accepts", () => {
  it("are those of the module list, and no other", () => {
    expect(ModuleArgSchema.options).toEqual(MODULE_NAMES);
  });
});
