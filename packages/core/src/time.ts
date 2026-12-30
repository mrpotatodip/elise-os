type Brand<Value, Name extends string> = Value & { readonly brand: Name };

export type Instant = Brand<number, "Instant">;
export type BusinessDate = Brand<string, "BusinessDate">;
export type LocalTime = Brand<number, "LocalTime">;
export type TimeZone = Brand<string, "TimeZone">;
export type Weekday = "mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun";

export type StoreClock = {
  readonly timezone: TimeZone;
  readonly dayCutoff: LocalTime;
};

export type LocalMoment = {
  readonly date: BusinessDate;
  readonly time: LocalTime;
};

const MINUTES_PER_DAY = 1440;
const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/u;
const WEEKDAYS: readonly Weekday[] = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];

export function parseInstant(epochMilliseconds: number): Instant {
  if (!Number.isSafeInteger(epochMilliseconds)) {
    throw new RangeError(`An instant is whole epoch milliseconds: ${epochMilliseconds}`);
  }
  // SAFETY: checked above to be a whole number of milliseconds.
  return epochMilliseconds as Instant;
}

export function parseLocalTime(minutesAfterMidnight: number): LocalTime {
  if (!Number.isInteger(minutesAfterMidnight) || minutesAfterMidnight < 0 || minutesAfterMidnight >= MINUTES_PER_DAY) {
    throw new RangeError(`A local time is whole minutes from 0 to 1439: ${minutesAfterMidnight}`);
  }
  // SAFETY: checked above to be a minute of the day.
  return minutesAfterMidnight as LocalTime;
}

export function parseBusinessDate(text: string): BusinessDate {
  const match = DATE_PATTERN.exec(text);
  if (match === null) throw new RangeError(`A business date is YYYY-MM-DD: ${text}`);
  const [, year, month, day] = match.map(Number);
  const calendar = new Date(Date.UTC(year ?? 0, (month ?? 0) - 1, day ?? 0));
  const isRealDate =
    calendar.getUTCFullYear() === year && calendar.getUTCMonth() + 1 === month && calendar.getUTCDate() === day;
  if (!isRealDate) throw new RangeError(`Not a calendar date: ${text}`);
  // SAFETY: checked above to be a real YYYY-MM-DD date.
  return text as BusinessDate;
}

export function parseTimeZone(name: string): TimeZone {
  const canonical = new Intl.DateTimeFormat("en-US", { timeZone: name }).resolvedOptions().timeZone;
  // SAFETY: Intl.DateTimeFormat throws a RangeError for an unknown time zone and names it canonically.
  return canonical as TimeZone;
}

function utcCalendarDate(date: BusinessDate): Date {
  const [year, month, day] = date.split("-").map(Number);
  return new Date(Date.UTC(year ?? 0, (month ?? 0) - 1, day ?? 0));
}

function formatDate(calendar: Date): BusinessDate {
  const year = String(calendar.getUTCFullYear()).padStart(4, "0");
  const month = String(calendar.getUTCMonth() + 1).padStart(2, "0");
  const day = String(calendar.getUTCDate()).padStart(2, "0");
  return parseBusinessDate(`${year}-${month}-${day}`);
}

export function previousDate(date: BusinessDate): BusinessDate {
  const calendar = utcCalendarDate(date);
  calendar.setUTCDate(calendar.getUTCDate() - 1);
  return formatDate(calendar);
}

export function weekdayOf(date: BusinessDate): Weekday {
  const weekday = WEEKDAYS[utcCalendarDate(date).getUTCDay()];
  if (weekday === undefined) throw new RangeError(`No weekday for ${date}`);
  return weekday;
}

export function localMomentOf(at: Instant, timezone: TimeZone): LocalMoment {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(at));
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((entry) => entry.type === type)?.value ?? "";
  return {
    date: parseBusinessDate(`${part("year")}-${part("month")}-${part("day")}`),
    time: parseLocalTime(Number(part("hour")) * 60 + Number(part("minute"))),
  };
}

export function businessDateOf(at: Instant, clock: StoreClock): BusinessDate {
  const local = localMomentOf(at, clock.timezone);
  return local.time < clock.dayCutoff ? previousDate(local.date) : local.date;
}
