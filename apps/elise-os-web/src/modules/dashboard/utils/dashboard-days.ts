import { PriceDaySchema, type PriceDay } from "@repo/contracts";

const LABELS = {
  mon: "Mon",
  tue: "Tue",
  wed: "Wed",
  thu: "Thu",
  fri: "Fri",
  sat: "Sat",
  sun: "Sun",
  holiday: "Holidays",
} satisfies Record<PriceDay, string>;

const WEEK = PriceDaySchema.options.filter((day) => day !== "holiday");

// -----
// Days in a row join: "Mon–Fri", "Mon, Wed", "Sat–Sun, Holidays". Empty for
// every day: the list then says nothing about days.
// -----
export const daysLabel = (days: readonly PriceDay[]) => {
  if (PriceDaySchema.options.every((day) => days.includes(day))) return "";
  const runs: PriceDay[][] = [];
  WEEK.forEach((day, index) => {
    if (!days.includes(day)) return;
    const last = runs.at(-1);
    const previous = WEEK[index - 1];
    if (last !== undefined && previous !== undefined && last.includes(previous)) last.push(day);
    else runs.push([day]);
  });
  const parts = runs.map((run) => {
    const [first, ...rest] = run.map((day) => LABELS[day]);
    const end = rest.at(-1);
    return end === undefined ? first : `${first}–${end}`;
  });
  if (!days.includes("holiday")) return parts.join(", ");
  return parts.length === 0 ? "Holidays only" : [...parts, LABELS.holiday].join(", ");
};
