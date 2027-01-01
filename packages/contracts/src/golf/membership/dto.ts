import { z } from "zod";

export const MemberNumberSchema = z.string().trim().min(1).max(32);

export const MembershipStatusSchema = z.enum(["active", "ended"]);

export const CreateMembershipBodySchema = z.strictObject({ partyId: z.uuid(), number: MemberNumberSchema });

export const MembershipParamSchema = z.object({ membershipId: z.uuid() });

export const MembershipSchema = z.object({
  id: z.uuid(),
  partyId: z.uuid(),
  name: z.string(),
  number: z.string(),
  status: MembershipStatusSchema,
});
export const MembershipListSchema = z.array(MembershipSchema);

export type MemberNumber = z.infer<typeof MemberNumberSchema>;
export type MembershipStatus = z.infer<typeof MembershipStatusSchema>;
export type CreateMembershipBody = z.infer<typeof CreateMembershipBodySchema>;
export type MembershipParam = z.infer<typeof MembershipParamSchema>;
export type Membership = z.infer<typeof MembershipSchema>;
export type MembershipList = z.infer<typeof MembershipListSchema>;
