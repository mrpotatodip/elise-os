import { z } from "zod";

import { RoundStateSchema } from "../passport/index.ts";

export const GolfReportStoreParamSchema = z.object({ storeId: z.uuid() });
export const GolfReportQuerySchema = z.object({ date: z.iso.date() });

// -----
// `status` is the order's. `checkedOutBy` is null until the passport is paid.
// -----
export const ReportPassportSchema = z.object({
  orderId: z.uuid(),
  number: z.string(),
  paperSerial: z.string(),
  playerName: z.string(),
  status: z.enum(["open", "paid", "void"]),
  roundState: RoundStateSchema,
  checkedInBy: z.string(),
  checkedOutBy: z.string().nullable(),
});

// -----
// The caddie is null for fees of a round that has none.
// -----
export const CaddieFeesSchema = z.object({
  caddieId: z.uuid().nullable(),
  number: z.string().nullable(),
  name: z.string().nullable(),
  total: z.int(),
});

// -----
// The outlet is null for lines of terminals in none.
// -----
export const OutletSalesSchema = z.object({
  outletId: z.uuid().nullable(),
  name: z.string().nullable(),
  total: z.int(),
});

export const GolfDailyReportSchema = z.object({
  date: z.iso.date(),
  passports: z.array(ReportPassportSchema),
  roundsNotEnded: z.array(ReportPassportSchema),
  caddieFees: z.array(CaddieFeesSchema),
  outletSales: z.array(OutletSalesSchema),
});

export type GolfReportStoreParam = z.infer<typeof GolfReportStoreParamSchema>;
export type GolfReportQuery = z.infer<typeof GolfReportQuerySchema>;
export type ReportPassport = z.infer<typeof ReportPassportSchema>;
export type CaddieFees = z.infer<typeof CaddieFeesSchema>;
export type OutletSales = z.infer<typeof OutletSalesSchema>;
export type GolfDailyReport = z.infer<typeof GolfDailyReportSchema>;
