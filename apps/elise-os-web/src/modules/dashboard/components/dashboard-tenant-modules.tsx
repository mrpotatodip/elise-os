import { useState } from "react";

import type { TenantModulesListItem } from "@repo/contracts";
import { MODULE_NAMES } from "@repo/modules";

import { Button } from "#/components/ui/button";
import { Card } from "#/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "#/components/ui/table";

import { useDashboardTenantModules } from "../hooks/use-dashboard-tenant-modules.ts";
import { DashboardLoadState } from "./dashboard-load-state.tsx";
import { DashboardModuleSwitchDialog } from "./dashboard-module-switch-dialog.tsx";
import { DashboardPageHeader } from "./dashboard-page-header.tsx";

type Switch = { readonly tenant: TenantModulesListItem; readonly module: string; readonly on: boolean };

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
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Tenant</TableHead>
                {MODULE_NAMES.map((module) => (
                  <TableHead key={module}>{module}</TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {tenants.data.map((tenant) => (
                <TableRow key={tenant.id}>
                  <TableCell className="font-medium">{tenant.name}</TableCell>
                  {MODULE_NAMES.map((module) => {
                    const enabled = tenant.modules.includes(module);
                    const on = !enabled;
                    return (
                      <TableCell key={module}>
                        <span className="mr-3">{enabled ? "On" : "Off"}</span>
                        <Button
                          size="compact"
                          variant="ghost"
                          aria-label={`Switch ${module} ${on ? "on" : "off"} for ${tenant.name}`}
                          onClick={() => setAsked({ tenant, module, on })}
                        >
                          {on ? "Switch on" : "Switch off"}
                        </Button>
                      </TableCell>
                    );
                  })}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>
      {asked === undefined ? null : <DashboardModuleSwitchDialog {...asked} onClose={() => setAsked(undefined)} />}
    </>
  );
}
