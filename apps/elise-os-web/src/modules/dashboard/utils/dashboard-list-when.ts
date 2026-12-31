import type { PriceList } from "@repo/contracts";

import { daysLabel } from "./dashboard-days.ts";
import { formatDate } from "./dashboard-moments.ts";

// -----
// A window in minutes after midnight: "4:00–7:00 PM", "11:00 AM–2:00 PM".
// -----
const clock = (minutes: number) => {
  const hour = Math.floor(minutes / 60);
  const rest = String(minutes % 60).padStart(2, "0");
  return { time: `${hour % 12 || 12}:${rest}`, half: hour < 12 ? "AM" : "PM" };
};

const windowText = (window: NonNullable<PriceList["window"]>) => {
  const start = clock(window.start);
  const end = clock(window.end);
  const from = start.half === end.half ? start.time : `${start.time} ${start.half}`;
  return `${from}–${end.time} ${end.half}`;
};

const datesText = ({ validFrom, validTo }: PriceList) => {
  if (validFrom === null) return validTo === null ? "" : `Until ${formatDate(validTo)}`;
  if (validTo === null) return `From ${formatDate(validFrom)}`;
  return validFrom === validTo ? formatDate(validFrom) : `${formatDate(validFrom)} to ${formatDate(validTo)}`;
};

export const listWhen = (list: PriceList) => {
  if (list.standard) return "Always";
  const window = list.window === null ? "" : windowText(list.window);
  return [datesText(list), daysLabel(list.days), window].filter(Boolean).join(" · ") || "Every day";
};
