import { z } from "zod";

export const DailySummaryStoreParamSchema = z.object({ storeId: z.uuid() });
export const DailySummaryQuerySchema = z.object({ date: z.iso.date() });

// -----
// Each is what moved that way, so a payout is positive too.
// -----
export const TenderMoneySchema = z.object({
  tenderTypeId: z.uuid(),
  tenderName: z.string(),
  sales: z.int(),
  tips: z.int(),
  paidIn: z.int(),
  payouts: z.int(),
});

const SoldAmountSchema = z.object({ quantity: z.int(), net: z.int() });

export const CategorySoldSchema = z.object({
  categoryId: z.uuid(),
  categoryName: z.string(),
  paid: SoldAmountSchema,
  open: SoldAmountSchema,
});

export const DailySummarySchema = z.object({
  date: z.iso.date(),
  money: z.array(TenderMoneySchema),
  sold: z.array(CategorySoldSchema),
});

export type DailySummaryStoreParam = z.infer<typeof DailySummaryStoreParamSchema>;
export type DailySummaryQuery = z.infer<typeof DailySummaryQuerySchema>;
export type TenderMoney = z.infer<typeof TenderMoneySchema>;
export type CategorySold = z.infer<typeof CategorySoldSchema>;
export type DailySummary = z.infer<typeof DailySummarySchema>;
