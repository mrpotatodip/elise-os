import type { SkuChargeType } from "@repo/contracts";

export const GOLF_CHARGE_LABELS = {
  green: "Green fee",
  cart: "Cart fee",
  users: "User's fee",
  caddie: "Caddie fee",
  insurance: "Insurance fee",
  environmental: "Environmental fee",
  lost_key: "Lost locker key",
} satisfies Record<NonNullable<SkuChargeType["chargeType"]>, string>;
