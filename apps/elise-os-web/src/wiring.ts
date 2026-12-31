import { MODULE_CONTRACTS } from "@repo/contracts";

import type { ModuleName } from "@repo/modules";

import type { WebModule } from "#/lib/terminal-module";
import { golfDashboard, golfRegister, type GolfAction, type GolfOrderPart } from "#/modules/golf";

// -----
// Where the modules join the web app (ADR 0036): the only file outside a
// module's own folder that names a module above the POS. The POS's actions and
// screens are the terminal's own.
// -----
export const WEB_MODULES = {
  pos: {},
  golf: { terminal: golfRegister, dashboard: golfDashboard },
} satisfies Record<ModuleName, WebModule> & Record<keyof typeof MODULE_CONTRACTS, WebModule>;

export type WiredAction = GolfAction;

export type WiredOrderParts = { readonly golf?: GolfOrderPart };
