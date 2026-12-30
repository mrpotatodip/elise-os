import type { Id } from "@repo/core";
import type { StaffContext, TerminalRef, Tx } from "@repo/db";

import type { AppDeps, Bindings } from "#/lib/app-deps";

export type Session = {
  readonly sessionId: string;
  readonly login: { readonly id: Id<"Login">; readonly email: string; readonly name: string };
  readonly tenantId: Id<"Tenant"> | null;
};

export type AppEnv = {
  Bindings: Bindings;
  Variables: { deps: AppDeps; session: Session; tx: Tx; staff: StaffContext; terminal: TerminalRef };
};
