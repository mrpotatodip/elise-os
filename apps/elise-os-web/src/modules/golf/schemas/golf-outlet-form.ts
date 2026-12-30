import { z } from "zod";

export const OutletFormSchema = z.object({
  name: z.string().trim().min(1, "Type the outlet's name").max(64, "At most 64 characters"),
});
