import type { ClosedShift, OpenShift } from "@repo/contracts";
import type { Shift, ShiftClose } from "@repo/db";

export const toOpenShift = ({ id, openingFloat, openedBy, openedAt }: Shift): OpenShift => ({
  id,
  status: "open",
  openingFloat,
  openedBy,
  openedAt: openedAt.toISOString(),
});

export const toClosedShift = (shift: Shift, close: ShiftClose): ClosedShift => ({
  ...toOpenShift(shift),
  status: "closed",
  closedBy: close.closedBy,
  closedAt: close.closedAt.toISOString(),
  countedCash: close.countedCash,
  expectedCash: close.expectedCash,
  variance: close.variance,
  reason: close.reason,
});
