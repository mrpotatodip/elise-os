import { Hono } from "hono";
import { LendLockerKeyBodySchema, PassportParamSchema } from "@repo/contracts";
import { Effect } from "effect";

import { runEffect } from "#/lib/effect-runner";
import { zValidator } from "#/lib/zod-validator";
import { getPassportSvc, lendLockerKeySvc } from "#/modules/golf/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();

app.post(
  "/golf/passports/:orderId/locker-keys",
  zValidator("param", PassportParamSchema),
  zValidator("json", LendLockerKeyBodySchema),
  async (c) => {
    const { orderId } = c.req.valid("param");
    const body = c.req.valid("json");
    const [deps, tx, terminal, staff] = [c.get("deps"), c.get("tx"), c.get("terminal"), c.get("staff")];
    const lend = lendLockerKeySvc(deps, tx, terminal, staff, orderId, body);
    const data = await runEffect(Effect.andThen(lend, getPassportSvc(tx, terminal, orderId)));
    return c.json({ data, error: null }, 201);
  },
);

export default app;
