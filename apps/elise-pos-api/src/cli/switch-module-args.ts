import { z } from "zod";

import { ModuleArgSchema } from "./create-tenant-args.ts";

// -----
// A switch with no role passes through, so that the refusal can list the
// tenant's roles.
// -----
export const SwitchModuleArgsSchema = z.object({
  direction: z.enum(["on"]),
  tenant: z.uuid(),
  module: ModuleArgSchema,
  role: z.string().min(1).optional(),
});
