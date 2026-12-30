import { z } from "zod";

export const SignInBodySchema = z.object({ email: z.email(), password: z.string().min(1) });
export const AcknowledgedSchema = z.object({ ok: z.literal(true) });

export type SignInBody = z.infer<typeof SignInBodySchema>;
export type Acknowledged = z.infer<typeof AcknowledgedSchema>;
