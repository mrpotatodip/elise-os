import { Hono } from "hono";
import { CloseLockerKeyBodySchema, LockerKeyParamSchema } from "@repo/contracts";

import { runEffect } from "#/lib/effect-runner";
import { zValidator } from "#/lib/zod-validator";
import { closeLockerKeyOnlineSvc } from "#/modules/golf/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();

app.patch(
  "/golf/passports/:orderId/locker-keys/:loanId",
  zValidator("param", LockerKeyParamSchema),
  zValidator("json", CloseLockerKeyBodySchema),
  async (c) => {
    const { orderId, loanId } = c.req.valid("param");
    const body = c.req.valid("json");
    const [deps, tx, terminal, staff] = [c.get("deps"), c.get("tx"), c.get("terminal"), c.get("staff")];
    const data = await runEffect(closeLockerKeyOnlineSvc(deps, tx, terminal, staff, { orderId, loanId }, body));
    return c.json({ data, error: null });
  },
);

export default app;
