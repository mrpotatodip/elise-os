import { Hono } from "hono";
import { CreatePartyBodySchema } from "@repo/contracts";

import { runEffect } from "#/lib/effect-runner";
import { zValidator } from "#/lib/zod-validator";
import { createPartySvc } from "#/modules/parties/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();

app.post("/", zValidator("json", CreatePartyBodySchema), async (c) => {
  const data = await runEffect(createPartySvc(c.get("deps"), c.get("tx"), c.get("staff"), c.req.valid("json")));
  return c.json({ data, error: null }, 201);
});

export default app;
