export const GOLF_PERMISSIONS = ["caddie.manage", "membership.manage", "round.mark"] as const;

export type GolfPermission = (typeof GOLF_PERMISSIONS)[number];
