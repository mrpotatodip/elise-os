import { partyStaff } from "@repo/db";
import { and, eq } from "drizzle-orm";

import type { buildApp } from "#/app";
import { requireModule } from "#/lib/require-module";
import { requireSession } from "#/lib/require-session";
import { tenantSession } from "#/lib/tenant-session";
import { zValidator } from "#/lib/zod-validator";
import { NotFoundError } from "#/lib/errors";
import { z } from "zod";

const StoresBodySchema = z.object({ storeIds: z.array(z.uuid()).min(1), fail: z.boolean().default(false) });

// -----
// No module has a route yet, so these stand in: each changes the stores of a
// staff role, behind the middleware a module route takes.
// -----
export const addModuleRoutes = (app: ReturnType<typeof buildApp>) => {
  for (const module of ["pos", "golf"] as const) {
    app.use(`/${module}-test/*`, requireSession, tenantSession, requireModule(module));
    app.put(`/${module}-test/staff/:staffId`, zValidator("json", StoresBodySchema), async (c) => {
      const { storeIds, fail } = c.req.valid("json");
      const changed = await c
        .get("tx")
        .update(partyStaff)
        .set({ storeIds })
        .where(and(eq(partyStaff.tenantId, c.get("staff").tenantId), eq(partyStaff.partyId, c.req.param("staffId"))))
        .returning({ staffId: partyStaff.partyId });
      if (changed.length === 0) throw new NotFoundError();
      if (fail) throw new Error("The request failed after its write");
      return c.json({ data: changed[0], error: null });
    });
  }
};
