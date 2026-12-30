import { describe, expect, it } from "vitest";

import { parseId } from "../ids.ts";
import { businessDateOf, parseBusinessDate, parseInstant, parseLocalTime, parseTimeZone, weekdayOf } from "../time.ts";

const manila = { timezone: parseTimeZone("Asia/Manila"), dayCutoff: parseLocalTime(240) };

describe("businessDateOf", () => {
  it.each([
    { utc: "2026-12-31T17:30:00Z", local: "01:30 on 1 January", date: "2026-12-31" },
    { utc: "2026-12-31T20:00:00Z", local: "04:00 on 1 January", date: "2027-01-01" },
    { utc: "2026-12-31T19:59:00Z", local: "03:59 on 1 January", date: "2026-12-31" },
    { utc: "2027-01-01T15:59:00Z", local: "23:59 on 1 January", date: "2027-01-01" },
  ])("puts a sale at $local in business date $date", ({ utc, date }) => {
    expect(businessDateOf(parseInstant(Date.parse(utc)), manila)).toBe(date);
  });

  it("uses the calendar date when the cut-off is midnight", () => {
    const midnight = { timezone: manila.timezone, dayCutoff: parseLocalTime(0) };
    expect(businessDateOf(parseInstant(Date.parse("2026-12-31T16:00:00Z")), midnight)).toBe("2027-01-01");
  });
});

describe("weekdayOf", () => {
  it.each([
    { date: "2027-01-01", weekday: "fri" },
    { date: "2027-01-03", weekday: "sun" },
    { date: "2028-02-29", weekday: "tue" },
  ])("gives $weekday for $date", ({ date, weekday }) => {
    expect(weekdayOf(parseBusinessDate(date))).toBe(weekday);
  });
});

describe("parsers", () => {
  it.each(["2027-02-29", "2027-13-01", "27-01-01", "2027-1-1"])("refuses the business date %s", (text) => {
    expect(() => parseBusinessDate(text)).toThrow(RangeError);
  });

  it.each([-1, 1440, 30.5])("refuses the local time %s", (minutes) => {
    expect(() => parseLocalTime(minutes)).toThrow(RangeError);
  });

  it("refuses an instant that is not whole milliseconds", () => {
    expect(() => parseInstant(1.5)).toThrow(RangeError);
  });

  it("refuses an unknown time zone", () => {
    expect(() => parseTimeZone("Mars/Olympus")).toThrow(RangeError);
  });

  it.each(["0190f3a2-7c4e-4b1a-9c2d-3e4f5a6b7c8d", "0190F3A2-7C4E-7B1A-9C2D-3E4F5A6B7C8D", "not-a-uuid"])(
    "refuses the ID %s",
    (text) => {
      expect(() => parseId(text)).toThrow(RangeError);
    },
  );

  it("accepts a lowercase UUIDv7", () => {
    expect(parseId("0190f3a2-7c4e-7b1a-9c2d-3e4f5a6b7c8d")).toBe("0190f3a2-7c4e-7b1a-9c2d-3e4f5a6b7c8d");
  });
});
