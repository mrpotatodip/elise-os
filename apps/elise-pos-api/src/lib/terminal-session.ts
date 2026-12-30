import { createMiddleware } from "hono/factory";
import { findStoreStaff, findTerminalByCredential, setStaffSetting, terminalScope, withTenant } from "@repo/db";

import { dbQuery, runEffect } from "#/lib/effect-runner";
import { AppError, UnauthorizedError } from "#/lib/errors";
import { hashSecretToken } from "#/lib/secret-token";
import { isStaffSessionOf, readStaffSession } from "#/lib/staff-session-token";
import { RolledBack } from "#/lib/tenant-session";
import type { AppEnv } from "#/types/app-env";

const BEARER = /^Bearer ([\w-]+)$/u;

const unpaired = () => new UnauthorizedError("Pair this terminal first");
const signedOut = () => new UnauthorizedError("Sign in with your staff PIN");

// -----
// Everything after this middleware runs inside one tenant transaction scoped to
// the terminal's one store. The tenant and store are read from the terminal row
// the device credential names, and nothing in the request can change them
// (tenancy 2.3). A revoked terminal's credential names no row.
// -----
export const terminalDevice = createMiddleware<AppEnv>(async (c, next) => {
  const deps = c.get("deps");
  const credential = BEARER.exec(c.req.header("authorization") ?? "")?.[1];
  if (credential === undefined) throw unpaired();
  const credentialHash = await hashSecretToken(credential);
  const terminal = await deps.authDb((db) => findTerminalByCredential(db, credentialHash));
  if (terminal === null) throw unpaired();
  c.set("terminal", terminal);
  try {
    await deps.tenantDb((db) =>
      withTenant(db, terminalScope(terminal), async (tx) => {
        c.set("tx", tx);
        await next();
        const kept = c.error instanceof AppError && c.error.keepsWrites;
        if (c.error !== undefined && !kept) throw new RolledBack();
      }),
    );
  } catch (error) {
    if (!(error instanceof RolledBack)) throw error;
  }
});

// -----
// Runs after `terminalDevice`. The staff role is read on every request, so an
// ended role or a new store list takes effect at once.
// -----
export const terminalStaff = createMiddleware<AppEnv>(async (c, next) => {
  const deps = c.get("deps");
  const tx = c.get("tx");
  const { tenantId, storeId, id: terminalId } = c.get("terminal");
  const session = readStaffSession(c.req.header("x-staff-session") ?? "");
  if (session === null || session.expiresAt <= deps.now()) throw signedOut();
  const staff = await runEffect(dbQuery(() => findStoreStaff(tx, tenantId, storeId, session.staffId)));
  if (!staff?.pinVerifier) throw signedOut();
  if (!(await isStaffSessionOf(deps.authSecret, session, terminalId, staff.pinVerifier))) throw signedOut();
  await setStaffSetting(tx, staff.id);
  c.set("staff", { tenantId, staffId: staff.id, storeIds: [storeId], permissions: staff.permissions });
  await next();
});
