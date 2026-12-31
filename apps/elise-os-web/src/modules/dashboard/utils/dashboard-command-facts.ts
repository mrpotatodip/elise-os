import { z } from "zod";

import type { SyncAction } from "@repo/contracts";

import { codeWords } from "./dashboard-code-words.ts";

const MONEY = new Set([
  "openingFloat",
  "countedCash",
  "amount",
  "tendered",
  "change",
  "tip",
  "price",
  "unitPrice",
  "standardPrice",
  "net",
]);

// -----
// Ids and versions say nothing to a person: they stay in the technical details.
// -----
const HIDDEN = /(^id|Id|Ids|^version|Version)$/u;

const BodySchema = z.object({ body: z.record(z.string(), z.json()) });
const AmountSchema = z.number();
const TextSchema = z.union([z.string(), z.number()]);

const words = (key: string) => codeWords(key.replaceAll(/([A-Z])/g, "_$1"));

export const commandFacts = (
  command: SyncAction["command"],
  money: (minor: number) => string,
): (readonly [string, string])[] => {
  const parsed = BodySchema.safeParse(command);
  if (!parsed.success) return [];
  return Object.entries(parsed.data.body).flatMap(([key, value]): (readonly [string, string])[] => {
    if (HIDDEN.test(key)) return [];
    const amount = AmountSchema.safeParse(value);
    if (amount.success && MONEY.has(key)) return [[words(key), money(amount.data)]];
    if (Array.isArray(value)) return value.length === 0 ? [] : [[words(key), String(value.length)]];
    const text = TextSchema.safeParse(value);
    return text.success && text.data !== "" ? [[words(key), String(text.data)]] : [];
  });
};
