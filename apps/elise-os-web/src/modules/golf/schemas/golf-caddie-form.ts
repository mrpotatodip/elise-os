import { z } from "zod";

export const GolfCaddieFormSchema = z.object({
  number: z.string().trim().min(1, "Type the caddie's number").max(16, "At most 16 characters"),
  name: z.string().trim().min(1, "Type the caddie's name").max(200, "At most 200 characters"),
});
