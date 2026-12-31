import { z } from "zod";

export const LockerKeyFormSchema = z.object({
  keyNumber: z.string().trim().min(1, "Type the key's number").max(16, "At most 16 characters"),
});
