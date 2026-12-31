import { MODULE_NAMES } from "@repo/modules";
import { z } from "zod";

export const ModuleArgSchema = z.enum(MODULE_NAMES);

export const CreateTenantArgsSchema = z.object({
  name: z.string().trim().min(1),
  currency: z.string().regex(/^[A-Z]{3}$/u),
  store: z.string().trim().min(1),
  timezone: z.string().min(1),
  "day-cutoff": z.coerce.number().int().default(0),
  module: z.array(ModuleArgSchema).default([]),
  "manager-name": z.string().trim().min(1),
  "manager-email": z.email(),
});
