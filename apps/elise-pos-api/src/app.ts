import { Hono } from "hono";

import { type AppDeps, type Bindings, depsFromEnv } from "#/lib/app-deps";
import { AppError, NotFoundError } from "#/lib/errors";
import { requireModule, requireTerminalModule } from "#/lib/require-module";
import { requirePermission } from "#/lib/require-permission";
import { requireSession } from "#/lib/require-session";
import { tenantSession } from "#/lib/tenant-session";
import { terminalDevice, terminalStaff } from "#/lib/terminal-session";
import auth from "#/modules/auth";
import catalogue from "#/modules/catalogue";
import customerGroups from "#/modules/customer-groups";
import customers, { tillCustomers } from "#/modules/customers";
import dailySummary from "#/modules/daily-summary";
import golf, { golfDashboard } from "#/modules/golf";
import imports from "#/modules/imports";
import invites from "#/modules/invites";
import me from "#/modules/me";
import orders from "#/modules/orders";
import pairings from "#/modules/pairings";
import parties from "#/modules/parties";
import payments from "#/modules/payments";
import permissionRoles from "#/modules/permission-roles";
import prices from "#/modules/prices";
import shifts, { shiftReports } from "#/modules/shifts";
import staff from "#/modules/staff";
import stores from "#/modules/stores";
import sync, { syncActions } from "#/modules/sync";
import tenderTypes, { tillTenderTypes } from "#/modules/tender-types";
import terminalCopy from "#/modules/terminal-copy";
import terminalSessions from "#/modules/terminal-sessions";
import terminals from "#/modules/terminals";
import type { AppEnv } from "#/types/app-env";

// -----
// Every JSON response is the envelope: `{ data, error: null }` on success and
// `{ data: null, error: { code, message } }` on failure (Hono JS 3.1). An error
// that is not an AppError answers 500 without its message, which may hold
// internals.
// -----
export const buildApp = (resolveDeps: (env: Bindings) => AppDeps = depsFromEnv) => {
  const app = new Hono<AppEnv>();

  app.use("*", async (c, next) => {
    c.set("deps", resolveDeps(c.env));
    await next();
  });

  app.get("/health", (c) => c.json({ data: { ok: true }, error: null }));
  app.route("/auth", auth);
  app.route("/invites", invites);
  app.route("/pairings", pairings);

  app.use("/me/*", requireSession);
  app.use("/stores/*", requireSession, tenantSession);
  app.use("/staff/*", requireSession, tenantSession, requirePermission("staff.manage"));
  app.use("/parties/*", requireSession, tenantSession);
  app.route("/parties", parties);
  app.use("/customers/*", requireSession, tenantSession);
  app.route("/customers", customers);
  app.use("/customer-groups/*", requireSession, tenantSession);
  app.route("/customer-groups", customerGroups);
  app.route("/me", me);
  app.route("/stores", stores);
  app.route("/staff", staff);
  app.use("/permission-roles/*", requireSession, tenantSession, requirePermission("staff.manage"));
  app.route("/permission-roles", permissionRoles);
  app.use("/terminals/*", requireSession, tenantSession, requirePermission("terminal.manage"));
  app.route("/terminals", terminals);
  app.use("/terminal/*", terminalDevice);
  app.on("GET", "/terminal/session", terminalStaff);
  app.use("/terminal/staff/:staffId/pin-lock", terminalStaff);
  app.route("/terminal", terminalSessions);
  app.use("/terminal/shifts/*", terminalStaff, requireModule("pos"));
  app.route("/terminal", shifts);
  app.use("/terminal/orders/*", terminalStaff, requireModule("pos"));
  app.use("/terminal/order-groups/*", terminalStaff, requireModule("pos"));
  app.route("/terminal", orders);
  app.use("/terminal/payments/*", terminalStaff, requireModule("pos"));
  app.route("/terminal", payments);
  app.use("/terminal/customers/*", terminalStaff);
  app.route("/terminal/customers", tillCustomers);
  app.use("/terminal/tender-types/*", terminalStaff, requireModule("pos"));
  app.route("/terminal", tillTenderTypes);
  app.use("/terminal/golf/*", terminalStaff, requireModule("pos"), requireModule("golf"));
  app.route("/terminal", golf);
  app.use("/terminal/copy", requireTerminalModule("pos"));
  app.route("/terminal", terminalCopy);
  app.use("/terminal/sync", requireTerminalModule("pos"));
  app.route("/terminal", sync);
  app.use("/pos/*", requireSession, tenantSession, requireModule("pos"));
  app.route("/pos", catalogue);
  app.route("/pos", prices);
  app.route("/pos", tenderTypes);
  app.route("/pos", imports);
  app.route("/pos", syncActions);
  app.route("/pos", shiftReports);
  app.route("/pos", dailySummary);
  app.use("/golf/*", requireSession, tenantSession, requireModule("golf"));
  app.use("/golf/outlets/*", requirePermission("terminal.manage"));
  app.use("/golf/skus/*", requirePermission("catalogue.manage"));
  app.route("/golf", golfDashboard);

  app.notFound(() => {
    throw new NotFoundError();
  });

  app.onError((err, c) => {
    if (err instanceof AppError) {
      return c.json({ data: null, error: { code: err.code, message: err.message } }, err.statusCode);
    }
    return c.json({ data: null, error: { code: "INTERNAL_ERROR", message: "Something went wrong" } }, 500);
  });

  return app;
};
