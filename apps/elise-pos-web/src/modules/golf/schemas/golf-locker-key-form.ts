import { z } from "zod";

export const KeyNumberSchema = z.string().trim().max(16, "At most 16 characters");

export const LockerKeyFormSchema = z.object({
  keyNumber: KeyNumberSchema.min(1, "Type the key's number"),
});
