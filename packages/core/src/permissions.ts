export const CORE_PERMISSIONS = ["party.view_ids", "staff.manage", "store.manage"] as const;

export type CorePermission = (typeof CORE_PERMISSIONS)[number];
