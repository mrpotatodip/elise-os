import { MemberNumberSchema } from "@repo/contracts";
import { z } from "zod";

const max = MemberNumberSchema.maxLength ?? Number.MAX_SAFE_INTEGER;

export const GolfMemberFormSchema = z.object({
  partyId: z.string().min(1, "Pick a customer"),
  number: z.string().trim().min(1, "Type the member number").max(max, `At most ${max} characters`),
});
