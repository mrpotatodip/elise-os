import { z } from "zod";

export const GolfChargeTypeFormSchema = z.object({
  skuId: z.string().min(1, "Pick a SKU"),
  chargeType: z.string().min(1, "Pick a golf charge"),
});
