export const CORE_PERMISSIONS = ["party.view_ids", "staff.manage", "store.manage", "terminal.manage"] as const;

export type CorePermission = (typeof CORE_PERMISSIONS)[number];
