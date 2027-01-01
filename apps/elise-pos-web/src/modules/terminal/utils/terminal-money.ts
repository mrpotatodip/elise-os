import { formatAmount as plainAmount, parseAmount as parsePlain } from "#/lib/money";

export { plainAmount };

const GROUPED = /^\s*\d{1,3}(?:,\d{3})+(?:\.\d*)?\s*$/u;

// -----
// Takes an amount as the screen shows it, "5,000.00". A comma anywhere else,
// such as "5,00", is no amount.
// -----
export const parseAmount = (text: string) => parsePlain(GROUPED.test(text) ? text.replaceAll(",", "") : text);

const WHOLE = /^[\d,]*/u;

const regroup = (text: string) =>
  text.replace(WHOLE, (whole) => whole.replaceAll(",", "").replace(/\B(?=(\d{3})+$)/gu, ","));

const commas = (text: string) => text.split(",").length;

// -----
// Groups the thousands of an amount while it is typed. A comma the person typed
// is left alone, so "5,00" stays no amount and never turns into 500.
// -----
export const groupTyped = (next: string, previous: string) =>
  commas(next) > commas(previous) || regroup(previous) !== previous ? next : regroup(next);

const FULL_DECIMALS = /\.\d{2}$/u;

// -----
// An amount after a key of the keypad: one decimal point and two decimals at
// most, as money has.
// -----
export const pressKey = (text: string, key: string) => {
  if (key === ".") return text.includes(".") ? text : `${text === "" ? "0" : text}.`;
  if (FULL_DECIMALS.test(text)) return text;
  return groupTyped(text === "0" ? key : `${text}${key}`, text);
};

export const deleteKey = (text: string) => groupTyped(text.slice(0, -1), text);

// -----
// With thousands grouped, for reading. A field takes `plainAmount`, easier to
// edit.
// -----
export const formatAmount = (minor: number) => plainAmount(minor).replace(/\B(?=(\d{3})+\.)/gu, ",");
