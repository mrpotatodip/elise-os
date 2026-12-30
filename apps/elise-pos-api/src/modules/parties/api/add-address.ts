import { Hono } from "hono";
import { AddressBodySchema, PartyParamSchema } from "@repo/contracts";

import { runEffect } from "#/lib/effect-runner";
import { zValidator } from "#/lib/zod-validator";
import { addAddressSvc } from "#/modules/parties/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();

app.post(
  "/:partyId/addresses",
  zValidator("param", PartyParamSchema),
  zValidator("json", AddressBodySchema),
  async (c) => {
    const { partyId } = c.req.valid("param");
    const data = await runEffect(
      addAddressSvc(c.get("deps"), c.get("tx"), c.get("staff"), partyId, c.req.valid("json")),
    );
    return c.json({ data, error: null }, 201);
  },
);

export default app;
