export const formatMoment = (iso: string, timeZone: string) =>
  new Intl.DateTimeFormat("en-PH", { dateStyle: "medium", timeStyle: "short", timeZone }).format(new Date(iso));
