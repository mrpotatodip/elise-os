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
export const EndStaffBodySchema = z.strictObject({ status: z.literal("ended"), endedAt: z.iso.datetime().optional() });
export const ChangeStaffBodySchema = z
  .strictObject({ roleId: z.uuid().optional(), storeIds: StoreIdsSchema.optional() })
  .refine((body) => body.roleId !== undefined || body.storeIds !== undefined, "Give a roleId or storeIds");
export const UpdateStaffBodySchema = z.union([EndStaffBodySchema, ChangeStaffBodySchema]);
export const StaffSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  roleId: z.uuid(),
  storeIds: StoreIdsSchema,
  status: z.enum(["active", "ended"]),
  endedAt: z.iso.datetime().nullable(),
});
export const StaffListItemSchema = StaffSchema.extend({ roleName: z.string(), pinLocked: z.boolean() });

export type StaffListItem = z.infer<typeof StaffListItemSchema>;
export type ChangeStaffBody = z.infer<typeof ChangeStaffBodySchema>;
export type CreateStaffBody = z.infer<typeof CreateStaffBodySchema>;
export type StaffParam = z.infer<typeof StaffParamSchema>;
export type SetStaffPinBody = z.infer<typeof SetStaffPinBodySchema>;
export type UpdateStaffBody = z.infer<typeof UpdateStaffBodySchema>;
export type Staff = z.infer<typeof StaffSchema>;
export type StaffPin = z.infer<typeof StaffPinSchema>;
