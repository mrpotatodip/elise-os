export const GOLF_PERMISSIONS = ["caddie.manage"] as const;

export type GolfPermission = (typeof GOLF_PERMISSIONS)[number];
