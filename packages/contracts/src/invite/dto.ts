import { z } from "zod";

export const CreateInviteBodySchema = z
  .object({ email: z.email().optional(), phone: z.e164().optional() })
  .refine((body) => (body.email === undefined) !== (body.phone === undefined), "Give an email or a phone, not both");
export const CreatedInviteSchema = z.object({ token: z.string(), expiresAt: z.iso.datetime() });
export const AcceptInviteBodySchema = z.object({
  token: z.string().min(1),
  password: z.string().min(12).max(128).optional(),
  email: z.email().optional(),
});

export type CreateInviteBody = z.infer<typeof CreateInviteBodySchema>;
export type CreatedInvite = z.infer<typeof CreatedInviteSchema>;
export type AcceptInviteBody = z.infer<typeof AcceptInviteBodySchema>;
