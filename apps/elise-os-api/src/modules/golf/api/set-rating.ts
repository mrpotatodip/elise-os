import { Hono } from "hono";
import { PassportParamSchema, SetRatingBodySchema } from "@repo/contracts";

import { runEffect } from "#/lib/effect-runner";
import { zValidator } from "#/lib/zod-validator";
import { setRatingSvc } from "#/modules/golf/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();

app.put(
  "/golf/passports/:orderId/rating",
  zValidator("param", PassportParamSchema),
  zValidator("json", SetRatingBodySchema),
  async (c) => {
    const { orderId } = c.req.valid("param");
    const data = await runEffect(
      setRatingSvc(c.get("tx"), c.get("terminal"), c.get("staff"), orderId, c.req.valid("json")),
    );
    return c.json({ data, error: null });
  },
);

export default app;
