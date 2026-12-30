import { z } from "zod";

import { parseAmount } from "../utils/terminal-money.ts";

const amount = z.string().refine((text) => parseAmount(text) !== null, "Enter an amount, such as 500 or 500.50");

export const AmountFormSchema = z.object({ amount, reason: z.string() });
export const CountFormSchema = z.object({ amount, reason: z.string().trim().min(1, "Enter a reason").max(500) });

export type AmountForm = z.infer<typeof AmountFormSchema>;
