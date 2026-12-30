import { CaddieNameSchema, CaddieNumberSchema } from "@repo/contracts";
import { z } from "zod";

const typed = (contract: z.ZodString, empty: string) => {
  const max = contract.maxLength ?? Number.MAX_SAFE_INTEGER;
  return z.string().trim().min(1, empty).max(max, `At most ${max} characters`);
};

export const GolfCaddieFormSchema = z.object({
  number: typed(CaddieNumberSchema, "Type the caddie's number"),
  name: typed(CaddieNameSchema, "Type the caddie's name"),
});
