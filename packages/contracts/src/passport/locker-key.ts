import { z } from "zod";

export const LockerKeyStatusSchema = z.enum(["out", "returned", "lost"]);

// -----
// `id` is the loan's: one key handed to one passport.
// -----
export const LendLockerKeyBodySchema = z.strictObject({
  id: z.uuidv7(),
  keyNumber: z.string().trim().min(1).max(16),
});

export const LockerKeyParamSchema = z.object({ orderId: z.uuid(), loanId: z.uuid() });

// -----
// A lost key adds the lost-key charge: `lineId` is the new order line's.
// -----
export const CloseLockerKeyBodySchema = z.discriminatedUnion("status", [
  z.strictObject({ status: z.literal("returned") }),
  z.strictObject({ status: z.literal("lost"), lineId: z.uuidv7(), priceDataVersion: z.int().nonnegative() }),
]);

// -----
// The queued line carries the price the device showed, which the server keeps
// (ADR 0019).
// -----
export const LostKeyLineBodySchema = z.strictObject({
  id: z.uuidv7(),
  skuId: z.uuidv7(),
  priceDataVersion: z.int().nonnegative(),
  standardPrice: z.int().nonnegative(),
  unitPrice: z.int().nonnegative(),
  priceRowId: z.uuidv7(),
});

export const LockerKeySchema = z.object({ id: z.uuid(), number: z.string(), status: LockerKeyStatusSchema });

const ChargeTypeSchema = z.enum(["lost_key"]).nullable();

export const SkuChargeTypeBodySchema = z.strictObject({ chargeType: ChargeTypeSchema });
export const SkuChargeTypeSchema = z.object({ skuId: z.uuid(), chargeType: ChargeTypeSchema });

export type LendLockerKeyBody = z.infer<typeof LendLockerKeyBodySchema>;
export type LockerKeyParam = z.infer<typeof LockerKeyParamSchema>;
export type CloseLockerKeyBody = z.infer<typeof CloseLockerKeyBodySchema>;
export type LostKeyLineBody = z.infer<typeof LostKeyLineBodySchema>;
export type LockerKey = z.infer<typeof LockerKeySchema>;
export type SkuChargeTypeBody = z.infer<typeof SkuChargeTypeBodySchema>;
export type SkuChargeType = z.infer<typeof SkuChargeTypeSchema>;
