import type { OpenShift } from "@repo/contracts";
import type { Shift } from "@repo/db";

export const toOpenShift = ({ id, openingFloat, openedBy, openedAt }: Shift): OpenShift => ({
  id,
  status: "open",
  openingFloat,
  openedBy,
  openedAt: openedAt.toISOString(),
});
