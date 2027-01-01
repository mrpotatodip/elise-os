import { Hono } from "hono";
import { DropBagBodySchema } from "@repo/contracts";

import { runEffect } from "#/lib/effect-runner";
import { zValidator } from "#/lib/zod-validator";
import { dropBagSvc } from "#/modules/golf/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();

app.post("/golf/bags", zValidator("json", DropBagBodySchema), async (c) => {
  const [deps, tx, terminal, staff] = [c.get("deps"), c.get("tx"), c.get("terminal"), c.get("staff")];
  const data = await runEffect(dropBagSvc(deps, tx, terminal, staff, c.req.valid("json")));
  return c.json({ data, error: null }, 201);
});

export default app;
