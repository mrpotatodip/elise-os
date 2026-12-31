import { MODULE_CONTRACTS } from "@repo/contracts";

import type { ModuleName } from "@repo/modules";

import type { TerminalModule, WebModule } from "#/lib/terminal-module";
import { golfDashboard, golfRegister, type GolfAction, type GolfOrderPart } from "#/modules/golf";

// -----
// What a module's entry in the contracts asks of the register, so that a missing
// part fails the typecheck. Every terminal module has a copy part by its type.
// -----
type ActionParts = Required<Pick<TerminalModule, "commands" | "draft" | "apply">>;
type WebPartsFor<Contract> = WebModule &
  (Contract extends { readonly syncCommands: readonly [] }
    ? object
    : { readonly terminal: TerminalModule & ActionParts }) &
  (Contract extends { readonly copy: object } ? { readonly terminal: TerminalModule } : object);

// -----
// Where the modules join the web app (ADR 0036): the only file outside a
// module's own folder that names a module above the POS. The POS's actions and
// screens are the terminal's own.
// -----
export const WEB_MODULES = {
  pos: {},
  golf: { terminal: golfRegister, dashboard: golfDashboard },
} satisfies Record<ModuleName, WebModule> & {
  [Name in keyof typeof MODULE_CONTRACTS]: WebPartsFor<(typeof MODULE_CONTRACTS)[Name]>;
};

export type WiredAction = GolfAction;

export type WiredOrderParts = { readonly golf?: GolfOrderPart };
