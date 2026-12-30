import { z } from "zod";

export const RoundFeeTypeSchema = z.enum(["green", "cart", "users", "caddie", "insurance", "environmental"]);

// -----
// Which golf charge a SKU is, or null for none.
// -----
const ChargeTypeSchema = z.enum([...RoundFeeTypeSchema.options, "lost_key"]).nullable();

export const SkuChargeTypeBodySchema = z.strictObject({ chargeType: ChargeTypeSchema });
export const SkuChargeTypeSchema = z.object({ skuId: z.uuid(), chargeType: ChargeTypeSchema });

export type RoundFeeType = z.infer<typeof RoundFeeTypeSchema>;
export type SkuChargeTypeBody = z.infer<typeof SkuChargeTypeBodySchema>;
export type SkuChargeType = z.infer<typeof SkuChargeTypeSchema>;

// -----
// An order line that sells a fee of a round, with the fee it was sold as.
// -----
export const RoundLineSchema = z.object({ lineId: z.uuid(), chargeType: RoundFeeTypeSchema });
export type RoundLine = z.infer<typeof RoundLineSchema>;
