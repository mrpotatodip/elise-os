import { parseBusinessDate } from "@repo/core";
import { describe, expect, it } from "vitest";

import { nextPassportCount, passportNumber } from "../index.ts";

const date = parseBusinessDate("2027-01-05");

describe("a passport number", () => {
  it.each([
    [1, "270105-FD1-001"],
    [42, "270105-FD1-042"],
    [1000, "270105-FD1-1000"],
  ])("is the store's date, the terminal code and the count %i", (count, number) => {
    expect(passportNumber(date, "FD1", count)).toBe(number);
  });

  it("counts from 1 again on each new date", () => {
    const first = nextPassportCount({ date: "", count: 0 }, date);
    const second = nextPassportCount(first, date);
    const nextDay = nextPassportCount(second, parseBusinessDate("2027-01-06"));
    expect([first.count, second.count, nextDay.count]).toEqual([1, 2, 1]);
  });
});
