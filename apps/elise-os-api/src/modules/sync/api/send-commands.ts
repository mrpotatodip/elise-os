import { Hono } from "hono";
import { syncBodySchema, syncCommandSchema } from "@repo/contracts";

import type { ApiModule } from "#/lib/api-module";
import { runEffect } from "#/lib/effect-runner";
import { zValidator } from "#/lib/zod-validator";
import { sendCommandsSvc } from "#/modules/sync/handlers";
import type { AppEnv } from "#/types/app-env";

// -----
// The commands a batch may hold depend on the modules the app was built with.
// -----
export default function sendCommandsAPI(modules: readonly ApiModule[]) {
  const commands = syncCommandSchema(modules.flatMap((module) => module.actions?.schemas ?? []));
  const app = new Hono<AppEnv>();

  app.post("/sync", zValidator("json", syncBodySchema(commands)), async (c) => {
    const body = c.req.valid("json");
    const data = await runEffect(sendCommandsSvc(c.get("deps"), c.get("tx"), c.get("terminal"), body));
    return c.json({ data, error: null });
  });

  return app;
}
