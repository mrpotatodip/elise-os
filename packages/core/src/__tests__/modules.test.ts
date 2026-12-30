import { describe, expect, it } from "vitest";

import { moduleListProblems } from "../modules.ts";

describe("a list of modules", () => {
  it("has no problem when every needed module is listed and none needs itself back", () => {
    expect(
      moduleListProblems([
        { name: "till", needs: [] },
        { name: "rooms", needs: ["till"] },
        { name: "spa", needs: ["till", "rooms"] },
      ]),
    ).toEqual([]);
  });

  it("names a needed module that is not listed", () => {
    expect(moduleListProblems([{ name: "spa", needs: ["rooms"] }])).toEqual(["spa needs rooms, which is not listed"]);
  });

  it("names a dependency cycle once", () => {
    expect(
      moduleListProblems([
        { name: "till", needs: ["spa"] },
        { name: "rooms", needs: ["till"] },
        { name: "spa", needs: ["rooms"] },
      ]),
    ).toEqual(["dependency cycle: till, spa, rooms, till"]);
  });
});
