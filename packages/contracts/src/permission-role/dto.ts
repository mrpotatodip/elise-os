import { z } from "zod";

export const CreatePermissionRoleBodySchema = z.strictObject({
  name: z.string().trim().min(1).max(100),
  permissions: z.array(z.string().min(1)).max(100),
});
export const UpdatePermissionRoleBodySchema = CreatePermissionRoleBodySchema.partial().refine(
  (body) => body.name !== undefined || body.permissions !== undefined,
  "Give a name or permissions",
);
export const PermissionRoleParamSchema = z.object({ roleId: z.uuid() });
export const PermissionRoleSchema = z.object({ id: z.uuid(), name: z.string(), permissions: z.array(z.string()) });
export const PermissionRoleListSchema = z.array(PermissionRoleSchema);

export type CreatePermissionRoleBody = z.infer<typeof CreatePermissionRoleBodySchema>;
export type UpdatePermissionRoleBody = z.infer<typeof UpdatePermissionRoleBodySchema>;
export type PermissionRole = z.infer<typeof PermissionRoleSchema>;
export type PermissionRoleList = z.infer<typeof PermissionRoleListSchema>;
