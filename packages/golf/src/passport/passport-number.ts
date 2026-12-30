import type { BusinessDate } from "@repo/core";

export type PassportCount = { readonly date: string; readonly count: number };

export const nextPassportCount = (last: PassportCount, date: BusinessDate): PassportCount => ({
  date,
  count: last.date === date ? last.count + 1 : 1,
});

// -----
// The terminal's code keeps numbers unique with no connection (ADR 0025).
// -----
export const passportNumber = (date: BusinessDate, terminalCode: string, count: number) =>
  `${date.slice(2).replaceAll("-", "")}-${terminalCode}-${String(count).padStart(3, "0")}`;

export const isPassportNumberOf = (number: string, terminalCode: string) =>
  number.slice(6).startsWith(`-${terminalCode}-`);
