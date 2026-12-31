const pad = (value: number) => String(value).padStart(2, "0");

export const minutesOf = (time: string) => {
  const [hours, minutes] = time.split(":").map(Number);
  return (hours ?? 0) * 60 + (minutes ?? 0);
};

export const timeOf = (minutes: number) => `${pad((minutes - (minutes % 60)) / 60)}:${pad(minutes % 60)}`;

// -----
// An instant as a `datetime-local` value on the store's clock.
// -----
export const storeLocal = (instant: number, timeZone: string) =>
  new Intl.DateTimeFormat("sv-SE", { timeZone, dateStyle: "short", timeStyle: "short" })
    .format(instant)
    .replace(" ", "T");

// -----
// `local` is a `datetime-local` value, read on the store's clock, not on the
// browser's: it gets the offset that time zone has then.
// -----
export const storeMoment = (local: string, timeZone: string) => {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone, timeZoneName: "longOffset" }).formatToParts(
    new Date(`${local}Z`),
  );
  const name = parts.find((part) => part.type === "timeZoneName")?.value ?? "GMT";
  return `${local}:00${name.slice(3) || "Z"}`;
};
