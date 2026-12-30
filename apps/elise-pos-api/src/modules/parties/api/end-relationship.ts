import { Hono } from "hono";
import { EndRelationshipBodySchema, RelationshipParamSchema } from "@repo/contracts";

import { runEffect } from "#/lib/effect-runner";
import { zValidator } from "#/lib/zod-validator";
import { endRelationshipSvc } from "#/modules/parties/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();

app.patch(
  "/:partyId/relationships/:relationshipId",
  zValidator("param", RelationshipParamSchema),
  zValidator("json", EndRelationshipBodySchema),
  async (c) => {
    const { endsOn } = c.req.valid("json");
    const data = await runEffect(endRelationshipSvc(c.get("tx"), c.get("staff"), c.req.valid("param"), endsOn));
    return c.json({ data, error: null });
  },
);

export default app;
