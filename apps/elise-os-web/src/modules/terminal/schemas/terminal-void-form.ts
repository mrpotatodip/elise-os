import { VoidReasonSchema } from "@repo/contracts";
import { z } from "zod";

export const VoidFormSchema = z.object({
  reason: z.string().refine((text) => VoidReasonSchema.safeParse(text).success, "Enter a reason"),
});
