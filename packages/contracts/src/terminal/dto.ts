import { z } from "zod";

import { StaffPinSchema } from "../staff/index.ts";

const TerminalCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9]{1,8}$/u, "A terminal code is 1 to 8 letters or digits");

export const CreateTerminalBodySchema = z.object({ storeId: z.uuid(), code: TerminalCodeSchema });
export const CreatedTerminalSchema = z.object({
  id: z.uuid(),
  storeId: z.uuid(),
  code: z.string(),
  pairingCode: z.string(),
  pairingExpiresAt: z.iso.datetime(),
});

export const TerminalQuerySchema = z.object({ storeId: z.uuid() });
export const TerminalListItemSchema = z.object({
  id: z.uuid(),
  code: z.string(),
  status: z.enum(["unpaired", "paired", "revoked"]),
  pairingExpiresAt: z.iso.datetime().nullable(),
});

export const TerminalParamSchema = z.object({ terminalId: z.uuid() });
export const UpdateTerminalBodySchema = z.object({ status: z.literal("revoked") });
export const RevokedTerminalSchema = z.object({
  id: z.uuid(),
  storeId: z.uuid(),
  code: z.string(),
  status: z.literal("revoked"),
  revokedAt: z.iso.datetime(),
  pinResetStaffIds: z.array(z.uuid()),
  pinResetStaff: z.array(z.object({ id: z.uuid(), name: z.string() })).optional(),
});
export const PairTerminalBodySchema = z.object({
  code: z
    .string()
    .transform((code) => code.replace(/[\s-]/gu, "").toUpperCase())
    .pipe(z.string().min(1)),
});
export const PairedTerminalSchema = z.object({
  credential: z.string(),
  terminal: z.object({ id: z.uuid(), code: z.string() }),
  store: z.object({ id: z.uuid(), name: z.string() }),
});

const StaffNameSchema = z.object({ id: z.uuid(), name: z.string() });

export const TerminalStaffListItemSchema = StaffNameSchema;
export const SignInStaffBodySchema = z.object({ staffId: z.uuid(), pin: StaffPinSchema });
export const StaffSessionSchema = z.object({
  token: z.string(),
  expiresAt: z.iso.datetime(),
  staff: StaffNameSchema,
});
export const CurrentStaffSessionSchema = z.object({
  staff: StaffNameSchema,
  terminalId: z.uuid(),
  storeId: z.uuid(),
});

export type CreateTerminalBody = z.infer<typeof CreateTerminalBodySchema>;
export type TerminalQuery = z.infer<typeof TerminalQuerySchema>;
export type TerminalListItem = z.infer<typeof TerminalListItemSchema>;
export type TerminalStaffListItem = z.infer<typeof TerminalStaffListItemSchema>;
export type SignInStaffBody = z.infer<typeof SignInStaffBodySchema>;
export type StaffSession = z.infer<typeof StaffSessionSchema>;
export type CurrentStaffSession = z.infer<typeof CurrentStaffSessionSchema>;
export type CreatedTerminal = z.infer<typeof CreatedTerminalSchema>;
export type TerminalParam = z.infer<typeof TerminalParamSchema>;
export type UpdateTerminalBody = z.infer<typeof UpdateTerminalBodySchema>;
export type RevokedTerminal = z.infer<typeof RevokedTerminalSchema>;
export type PairTerminalBody = z.infer<typeof PairTerminalBodySchema>;
export type PairedTerminal = z.infer<typeof PairedTerminalSchema>;
