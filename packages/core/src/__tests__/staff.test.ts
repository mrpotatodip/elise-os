import { describe, expect, it } from "vitest";

import { isStaffActive } from "../staff.ts";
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
