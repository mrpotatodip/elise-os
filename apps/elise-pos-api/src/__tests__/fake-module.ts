import { SyncLineBodySchema, syncEnvelope } from "@repo/contracts";
import { POS_MANIFEST } from "@repo/pos";
import { sql } from "drizzle-orm";
import { Effect } from "effect";
import { Hono } from "hono";
import { z } from "zod";

import type { ApiModule } from "#/lib/api-module";
import { Refused } from "#/lib/effect-runner";
import type { AppEnv } from "#/types/app-env";
import { API_MODULES } from "#/wiring";

import type { TestApp } from "./harness.ts";

// -----
// A module that exists only in tests. It needs the POS and uses every server
// extension point, with no edit to shared or POS code (ADR 0036).
// -----
const SellSchema = z.strictObject({
  ...syncEnvelope,
  type: z.literal("fake.sell"),
  orderId: z.uuidv7(),
  body: SyncLineBodySchema,
  refuse: z.boolean(),
});

// -----
// A terminal route's path starts with the module's name; a dashboard route is
// mounted under it.
// -----
const terminal = new Hono<AppEnv>();
terminal.get("/fake/ping", (c) => c.json({ data: { route: "terminal" }, error: null }));
const dashboard = new Hono<AppEnv>();
dashboard.get("/ping", (c) => c.json({ data: { route: "dashboard" }, error: null }));

// -----
// What the line hooks heard: `["added", orderId, lineId]` or
// `["split", fromLineId, toLineId]`.
// -----
export const lineEvents: string[][] = [];

// -----
// The orders the fake module refuses payment of.
// -----
export const unpayable = new Set<string>();

export const FAKE_MODULE = {
  manifest: { name: "fake", needs: [POS_MANIFEST.name], permissions: [], labels: {} },
  routes: { terminal, dashboard },
  copy: (_tx, { storeId }) => Effect.succeed({ storeId }),
  paymentCheck: (_tx, _terminal, orderId) =>
    Effect.succeed(
      unpayable.has(orderId) ? { code: "FAKE_UNPAID", message: "The fake module refuses this payment" } : null,
    ),
  lines: {
    added: (_deps, _tx, { orderId, lineIds }) =>
      Effect.sync(() => {
        for (const lineId of lineIds) lineEvents.push(["added", orderId, lineId]);
      }),
    split: (_tx, _terminal, { fromLineId, toLineId }) =>
      Effect.sync(() => {
        lineEvents.push(["split", fromLineId, toLineId]);
      }),
  },
  actions: {
    schemas: [SellSchema],
    apply: ({ sell }, command) =>
      Effect.gen(function* () {
        const { orderId, body, refuse } = SellSchema.parse(command);
        const flags = yield* sell(orderId, body);
        if (refuse) return yield* new Refused({ status: 409, code: "FAKE_REFUSED", message: "Refused" });
        return flags;
      }),
  },
} satisfies ApiModule;

export const WITH_FAKE = [...Object.values(API_MODULES), FAKE_MODULE];

// -----
// The database only allows the names of real modules, so a test drops that
// check to store this one.
// -----
export const switchModule = async (test: TestApp, tenantId: string, module: string, enabled: boolean) => {
  await test.query(sql`alter table tenant_modules drop constraint if exists tenant_modules_module`);
  await test.query(sql`
    insert into tenant_modules (tenant_id, module, enabled) values (${tenantId}, ${module}, ${enabled})
    on conflict (tenant_id, module) do update set enabled = ${enabled}`);
};
