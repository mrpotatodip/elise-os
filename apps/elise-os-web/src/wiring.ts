import type { ModuleName } from "@repo/modules";

import type { DashboardModule } from "#/lib/dashboard-module";
import { golfDashboard } from "#/modules/golf";

// -----
// Where the modules join the dashboard (ADR 0036): the only file outside a
// module's own folder that names a module above the POS. The POS's screens are
// the dashboard's own.
// -----
export const WEB_MODULES = {
  pos: {},
  golf: { dashboard: golfDashboard },
} satisfies Record<ModuleName, { readonly dashboard?: DashboardModule }>;
