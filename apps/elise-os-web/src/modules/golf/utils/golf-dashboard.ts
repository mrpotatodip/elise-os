import { ClipboardList, Flag, IdCard, LandPlot, Tag, Utensils } from "lucide-react";

import type { DashboardModule, DashboardPath, DashboardScreen } from "#/lib/dashboard-module";

export const golfDashboard = {
  title: "Golf",
  icon: LandPlot,
  screens: [
    { path: "charge-types", title: "Golf charges", needs: ["catalogue.manage"], icon: Tag },
    { path: "golf-report", title: "Golf report", needs: ["report.view"], icon: ClipboardList },
    { path: "caddies", title: "Caddies", needs: ["caddie.manage"], icon: Flag },
    { path: "members", title: "Members", needs: ["membership.manage"], icon: IdCard },
    { path: "outlets", title: "Outlets", needs: ["terminal.manage"], icon: Utensils },
  ],
} satisfies DashboardModule & { readonly screens: readonly (DashboardScreen & { readonly path: DashboardPath })[] };
