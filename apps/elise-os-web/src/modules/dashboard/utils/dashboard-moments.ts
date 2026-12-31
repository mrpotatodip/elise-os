import { businessDateOf, parseInstant, parseLocalTime, parseTimeZone } from "@repo/core";

import type { Store } from "@repo/contracts";

// -----
// The store's business date at `now`, by its timezone and day cut-off.
// -----
export const businessDay = (store: Store, now: number) =>
  businessDateOf(parseInstant(now), {
    timezone: parseTimeZone(store.timezone),
    dayCutoff: parseLocalTime(store.dayCutoffMinutes),
  });

// -----
// Day first, as the date pickers read, with the month named so it is never
// taken for the day: "1 Jan 2027", "7:39 AM".
// -----
const dayText = (moment: Date, timeZone: string) =>
  new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone }).format(moment);

export const formatTime = (iso: string, timeZone: string) =>
  new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone }).format(new Date(iso));

export const formatMoment = (iso: string, timeZone: string) =>
  `${dayText(new Date(iso), timeZone)}, ${formatTime(iso, timeZone)}`;

// -----
// A calendar date has no time zone: it is read and written at UTC, so it never
// slips a day.
// -----
export const formatDate = (date: string) => dayText(new Date(`${date}T00:00:00Z`), "UTC");

export const shiftDate = (date: string, days: number) => {
  const moved = new Date(`${date}T00:00:00Z`);
  moved.setUTCDate(moved.getUTCDate() + days);
  return moved.toISOString().slice(0, 10);
};
