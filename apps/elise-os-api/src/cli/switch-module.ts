import { parseArgs } from "node:util";

import { parseId } from "@repo/core";
import { onConnection, switchModuleOff, switchModuleOn } from "@repo/db";
import { z } from "zod";

import { newId } from "../lib/new-id.ts";
import { SwitchModuleArgsSchema } from "./switch-module-args.ts";

// -----
// Switches one module of one tenant. It connects as a member of
// elise_platform.
// -----
const EnvSchema = z.object({ PLATFORM_DATABASE_URL: z.string().min(1) });

const text = { type: "string" } as const;

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { tenant: text, module: text, role: text },
});
const args = SwitchModuleArgsSchema.parse({ ...values, direction: positionals[0] });
const env = EnvSchema.parse(process.env);

const tenantId = parseId<"Tenant">(args.tenant);

await onConnection(env.PLATFORM_DATABASE_URL, (db) =>
  args.direction === "off"
    ? switchModuleOff(db, { tenantId, module: args.module })
    : switchModuleOn(db, {
        tenantId,
        module: args.module,
        role: args.role,
        pos: {
          standardPriceListId: newId<"PriceList">(),
          counterChannelId: newId<"Channel">(),
          cashTenderTypeId: newId<"TenderType">(),
        },
      }),
);

process.stdout.write(`Switched ${args.module} ${args.direction} for tenant ${args.tenant}\n`);
