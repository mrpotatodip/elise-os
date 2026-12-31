import { Hono } from "hono";
import { AddRelationshipBodySchema, PartyParamSchema } from "@repo/contracts";

import { runEffect } from "#/lib/effect-runner";
import { zValidator } from "#/lib/zod-validator";
import { addRelationshipSvc } from "#/modules/parties/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();

app.post(
  "/:partyId/relationships",
  zValidator("param", PartyParamSchema),
  zValidator("json", AddRelationshipBodySchema),
  async (c) => {
    const { partyId } = c.req.valid("param");
    const data = await runEffect(
      addRelationshipSvc(c.get("deps"), c.get("tx"), c.get("staff"), partyId, c.req.valid("json")),
    );
    return c.json({ data, error: null }, 201);
  },
);

export default app;
