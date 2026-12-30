import { z } from "zod";

export const OpenShiftBodySchema = z.object({ id: z.uuidv7(), openingFloat: z.int().nonnegative() });
export const OpenShiftSchema = z.object({
  id: z.uuid(),
  status: z.literal("open"),
  openingFloat: z.int(),
  openedBy: z.uuid(),
  openedAt: z.iso.datetime(),
});

export const ShiftParamSchema = z.object({ shiftId: z.uuid() });
export const CloseShiftBodySchema = z.object({
  status: z.literal("closed"),
  commandId: z.uuidv7(),
  countedCash: z.int().nonnegative(),
  reason: z.string().trim().min(1).max(500),
});
export const ClosedShiftSchema = OpenShiftSchema.extend({
  status: z.literal("closed"),
  closedBy: z.uuid(),
  closedAt: z.iso.datetime(),
  countedCash: z.int(),
  expectedCash: z.int(),
  variance: z.int(),
  reason: z.string(),
});

export type OpenShiftBody = z.infer<typeof OpenShiftBodySchema>;
export type OpenShift = z.infer<typeof OpenShiftSchema>;
export type ShiftParam = z.infer<typeof ShiftParamSchema>;
export type CloseShiftBody = z.infer<typeof CloseShiftBodySchema>;
export type ClosedShift = z.infer<typeof ClosedShiftSchema>;
