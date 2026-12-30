import { z } from "zod";

const StoreIdsSchema = z.array(z.uuid()).min(1).nullable();
export const StaffPinSchema = z.string().regex(/^\d{4,6}$/u, "A staff PIN is 4 to 6 digits");

export const CreateStaffBodySchema = z
  .object({
    partyId: z.uuid().optional(),
    name: z.string().trim().min(1).optional(),
    roleId: z.uuid(),
    storeIds: StoreIdsSchema,
    pin: StaffPinSchema,
  })
  .refine((body) => (body.partyId === undefined) !== (body.name === undefined), "Give a partyId or a name, not both");
export const StaffParamSchema = z.object({ staffId: z.uuid() });
export const SetStaffPinBodySchema = z.object({ pin: StaffPinSchema });
export const UpdateStaffBodySchema = z.object({ status: z.literal("ended"), endedAt: z.iso.datetime().optional() });
export const StaffSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  roleId: z.uuid(),
  storeIds: StoreIdsSchema,
  status: z.enum(["active", "ended"]),
  endedAt: z.iso.datetime().nullable(),
});

export type CreateStaffBody = z.infer<typeof CreateStaffBodySchema>;
export type StaffParam = z.infer<typeof StaffParamSchema>;
export type SetStaffPinBody = z.infer<typeof SetStaffPinBodySchema>;
export type UpdateStaffBody = z.infer<typeof UpdateStaffBodySchema>;
export type Staff = z.infer<typeof StaffSchema>;
export type StaffPin = z.infer<typeof StaffPinSchema>;
