import { useState } from "react";

import type { TenantModuleListItem } from "@repo/contracts";
import { MODULE_NAMES } from "@repo/modules";

import { Button } from "#/components/ui/button";
import { Card } from "#/components/ui/card";
import { DataTable } from "#/components/ui/data-table";
import { dataTableColumns } from "#/lib/data-table";

import { useDashboardTenantModules } from "../hooks/use-dashboard-tenant-modules.ts";
import { DashboardLoadState } from "./dashboard-load-state.tsx";
import { DashboardModuleSwitchDialog } from "./dashboard-module-switch-dialog.tsx";
import { DashboardPageHeader } from "./dashboard-page-header.tsx";

type Switch = { readonly tenant: TenantModuleListItem; readonly module: string; readonly on: boolean };

type TenantRow = { readonly tenant: TenantModuleListItem; readonly onAsk: (asked: Switch) => void };

const column = dataTableColumns<TenantRow>();
const COLUMNS = column.columns([
  column.display({
    id: "tenant",
    header: "Tenant",
    meta: { cell: "font-medium" },
    cell: ({ row }) => row.original.tenant.name,
  }),
  ...MODULE_NAMES.map((module) =>
    column.display({
      id: `module:${module}`,
      header: module,
      cell: ({ row }) => {
        const { tenant, onAsk } = row.original;
        const enabled = tenant.modules.includes(module);
        const on = !enabled;
        return (
          <>
            <span className="mr-3">{enabled ? "On" : "Off"}</span>
            <Button
              variant="ghost"
              aria-label={`Switch ${module} ${on ? "on" : "off"} for ${tenant.name}`}
              onClick={() => onAsk({ tenant, module, on })}
            >
              {on ? "Switch on" : "Switch off"}
            </Button>
          </>
        );
      },
    }),
  ),
]);

export function DashboardTenantModules() {
  const tenants = useDashboardTenantModules();
  const [asked, setAsked] = useState<Switch>();

  return (
    <>
      <DashboardPageHeader title="Modules" description="Which modules each tenant has on." />
      <Card>
        {tenants.data === undefined ? (
          <DashboardLoadState error={tenants.error} onRetry={() => void tenants.refetch()} />
        ) : (
          <DataTable
            columns={COLUMNS}
            data={tenants.data.map((tenant) => ({ tenant, onAsk: setAsked }))}
            rowId={(row) => row.tenant.id}
          />
        )}
      </Card>
      {asked === undefined ? null : <DashboardModuleSwitchDialog {...asked} onClose={() => setAsked(undefined)} />}
    </>
  );
}
