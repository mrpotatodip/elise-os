import { moduleListProblems } from "@repo/core";
import { describe, expect, it } from "vitest";

import { grantablePermissions, MODULE_NAMES, MODULES } from "../index.ts";

describe("the list of every module", () => {
  it("has the POS, and golf, which needs it", () => {
    expect(MODULE_NAMES).toEqual(["pos", "golf"]);
    expect(MODULES.map((module) => module.needs)).toEqual([[], ["pos"]]);
  });

  it("has no dependency cycle and no unknown dependency", () => {
    expect(moduleListProblems(MODULES)).toEqual([]);
  });

  it("grants the core's permissions and those of the modules that are on, in the list's order", () => {
    expect(grantablePermissions(["golf", "pos"])).toEqual([
      "customer.manage",
      "party.view_ids",
      "staff.manage",
      "store.manage",
      "terminal.manage",
      "catalogue.manage",
      "price.manage",
      "price.open",
      "tender.manage",
      "report.view",
      "caddie.manage",
      "round.mark",
    ]);
    expect(grantablePermissions([])).toHaveLength(5);
  });
});
