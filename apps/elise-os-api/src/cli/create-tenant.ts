import { parseArgs } from "node:util";

import { parseLocalTime, parseTimeZone } from "@repo/core";
import { createTenant, onConnection } from "@repo/db";
import { hashPassword } from "better-auth/crypto";
import { z } from "zod";

import { newId } from "../lib/new-id.ts";
import { CreateTenantArgsSchema } from "./create-tenant-args.ts";

// -----
// Makes a tenant, its first store and its first manager. It connects as a
// member of elise_platform. The two secrets come from the environment, so
// neither shows in a process list or a shell history.
// -----
const EnvSchema = z.object({ PLATFORM_DATABASE_URL: z.string().min(1), MANAGER_PASSWORD: z.string().min(12) });

const text = { type: "string" } as const;

const { values } = parseArgs({
  options: {
    name: text,
    currency: text,
    store: text,
    timezone: text,
    "day-cutoff": text,
    module: { type: "string", multiple: true },
    "manager-name": text,
    "manager-email": text,
  },
});
const args = CreateTenantArgsSchema.parse(values);
const env = EnvSchema.parse(process.env);
const passwordHash = await hashPassword(env.MANAGER_PASSWORD);
const tenantId = newId<"Tenant">();

await onConnection(env.PLATFORM_DATABASE_URL, (db) =>
  createTenant(db, {
    tenantId,
    name: args.name,
    currency: args.currency,
    store: {
      id: newId<"Store">(),
      name: args.store,
      timezone: parseTimeZone(args.timezone),
      dayCutoff: parseLocalTime(args["day-cutoff"]),
    },
    modules: args.module,
    pos: {
      standardPriceListId: newId<"PriceList">(),
      counterChannelId: newId<"Channel">(),
      cashTenderTypeId: newId<"TenderType">(),
    },
    manager: {
      partyId: newId<"Staff">(),
      name: args["manager-name"],
      roleId: newId<"Role">(),
      login: { id: newId<"Login">(), accountId: newId<"Account">(), email: args["manager-email"], passwordHash },
    },
  }),
);

process.stdout.write(`Created tenant ${tenantId}\n`);
