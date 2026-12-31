import { MODULE_CONTRACTS } from "@repo/contracts";
import { GOLF_MANIFEST } from "@repo/golf";
import { POS_MANIFEST } from "@repo/pos";

import type { ModuleName } from "@repo/modules";

import type { ApiModule } from "#/lib/api-module";
import golfTerminal, { golfDashboard } from "#/modules/golf";
import {
  applyGolfActionSvc,
  golfCopySvc,
  joinRoundLinesSvc,
  lockerKeyRefusalSvc,
  splitRoundLineSvc,
} from "#/modules/golf/handlers";

// -----
// What a module's entry in the contracts asks of the API, so that a missing part
// fails the typecheck.
// -----
type ApiPartsFor<Contract> = ApiModule &
  (Contract extends { readonly syncCommands: readonly [] } ? object : Required<Pick<ApiModule, "actions">>) &
  (Contract extends { readonly copy: object } ? Required<Pick<ApiModule, "copy">> : object);

// -----
// Where the modules join the API (ADR 0036): the only file outside a module's
// own folder that names a module above the POS. The POS's routes and commands
// are the API's own.
// -----
export const API_MODULES = {
  pos: { manifest: POS_MANIFEST },
  golf: {
    manifest: GOLF_MANIFEST,
    routes: { terminal: golfTerminal, dashboard: golfDashboard },
    lines: { added: joinRoundLinesSvc, split: splitRoundLineSvc },
    copy: golfCopySvc,
    paymentCheck: lockerKeyRefusalSvc,
    actions: { schemas: MODULE_CONTRACTS.golf.syncCommands, apply: applyGolfActionSvc },
  },
} satisfies Record<ModuleName, ApiModule> & {
  [Name in keyof typeof MODULE_CONTRACTS]: ApiPartsFor<(typeof MODULE_CONTRACTS)[Name]>;
};

// -----
// Fails when a module has no entry in the contracts' wiring file.
// -----
MODULE_CONTRACTS satisfies Record<ModuleName, (typeof MODULE_CONTRACTS)[keyof typeof MODULE_CONTRACTS]>;
