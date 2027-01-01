import { describe, expect, it } from "vitest";

import { formatAmount, groupTyped, parseAmount } from "../utils/terminal-money.ts";

const typed = (keys: string) => [...keys].reduce((text, key) => groupTyped(text + key, text), "");

describe("an amount typed at the till", () => {
  it.each([0, 5_000, 500_000, 123_456_789])("reads back %i as the screen shows it", (minor) => {
    expect(parseAmount(formatAmount(minor))).toBe(minor);
  });

  it.each(["5,00", "1,0000", ",500", "5,000,", "1,000.555"])("refuses %s", (text) => {
    expect(parseAmount(text)).toBeNull();
  });

  it.each([
    ["5000", "5,000"],
    ["1234567.5", "1,234,567.5"],
    ["5,00", "5,00"],
  ])("shows %s, typed key by key, as %s", (keys, shown) => {
    expect(typed(keys)).toBe(shown);
  });
});
