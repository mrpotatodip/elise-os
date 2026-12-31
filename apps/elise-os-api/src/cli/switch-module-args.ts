import { z } from "zod";

import { ModuleArgSchema } from "./create-tenant-args.ts";

// -----
// A switch on with no role passes through, so that the refusal can list the
// tenant's roles. A switch off takes no role.
// -----
export const SwitchModuleArgsSchema = z.object({
  direction: z.enum(["on", "off"]),
  tenant: z.uuid(),
  module: ModuleArgSchema,
  role: z.string().min(1).optional(),
});
