import { describe, expect, it } from "vitest";

import { formatAmount, parseAmount } from "../utils/terminal-money.ts";

describe("an amount typed at the till", () => {
  it.each([0, 5_000, 500_000, 123_456_789])("reads back %i as the screen shows it", (minor) => {
    expect(parseAmount(formatAmount(minor))).toBe(minor);
  });

  it.each(["5,00", "1,0000", ",500", "5,000,", "1,000.555"])("refuses %s", (text) => {
    expect(parseAmount(text)).toBeNull();
  });
});
