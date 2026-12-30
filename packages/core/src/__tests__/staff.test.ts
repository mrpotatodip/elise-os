import { describe, expect, it } from "vitest";

import { parseId } from "../ids.ts";
import { coversStores, isStaffActive } from "../staff.ts";
import { parseInstant } from "../time.ts";

const NOW = parseInstant(1_800_000_000_000);

describe("isStaffActive", () => {
  it.each([
    ["no end time", null, true],
    ["an end time still to come", parseInstant(1_800_000_000_001), true],
    ["an end time that is now", NOW, false],
    ["an end time gone by", parseInstant(1_799_999_999_999), false],
  ])("with %s", (_, endedAt, active) => {
    expect(isStaffActive(endedAt, NOW)).toBe(active);
  });
});

describe("coversStores", () => {
  const a = parseId<"Store">("0190f3a2-7c4e-7b1a-9c2d-000000000001");
  const b = parseId<"Store">("0190f3a2-7c4e-7b1a-9c2d-000000000002");

  it.each([
    ["every store covers one", null, [a], true],
    ["every store covers every store", null, null, true],
    ["a list covers part of itself", [a, b], [b], true],
    ["a list covers no store off it", [a], [a, b], false],
    ["a list never covers every store", [a, b], null, false],
  ])("%s", (_, mine, theirs, covered) => {
    expect(coversStores(mine, theirs)).toBe(covered);
  });
});
