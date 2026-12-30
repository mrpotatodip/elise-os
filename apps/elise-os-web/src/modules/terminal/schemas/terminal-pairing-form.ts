import { z } from "zod";

export const PairingFormSchema = z.object({ code: z.string().regex(/[A-Za-z0-9]/u, "Enter the pairing code") });

export type PairingForm = z.infer<typeof PairingFormSchema>;
