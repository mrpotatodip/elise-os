import { z } from "zod";

import { TenderKindSchema } from "@repo/contracts";

const name = z.string().trim().min(1, "Enter a name");

export const DashboardHolidayFormSchema = z.object({ date: z.string().min(1, "Pick a date"), name });

export const DashboardTenderTypeFormSchema = z.object({
  name: name.max(100, "Use 100 characters or fewer"),
  key: z.string().trim().min(1, "Enter a key").max(40, "Use 40 characters or fewer"),
  kind: TenderKindSchema,
  opensDrawer: z.boolean(),
  needsReference: z.boolean(),
  givesChange: z.boolean(),
  takesTips: z.boolean(),
});

export type DashboardTenderTypeForm = z.infer<typeof DashboardTenderTypeFormSchema>;
