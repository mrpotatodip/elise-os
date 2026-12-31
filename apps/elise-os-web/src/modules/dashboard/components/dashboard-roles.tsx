import { useState } from "react";

import type { PermissionRole } from "@repo/contracts";
import { grantablePermissions } from "@repo/modules";

import { Button } from "#/components/ui/button";
import { Card } from "#/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "#/components/ui/table";

import { useDashboardRoles } from "../hooks/use-dashboard-roles.ts";
import { useDashboardMe } from "../hooks/use-dashboard.ts";
import { permissionLabel } from "../utils/dashboard-permissions.ts";
import { DashboardLoadState } from "./dashboard-load-state.tsx";
import { DashboardPageHeader } from "./dashboard-page-header.tsx";
import { DashboardRoleDialog } from "./dashboard-role-dialog.tsx";

export function DashboardRoles() {
  const roles = useDashboardRoles();
  const me = useDashboardMe().data;
  const held = me?.permissions ?? [];
  // -----
  // A module that is off shows none of its permissions. The role keeps them.
  // -----
  const grantable = grantablePermissions(me?.modules ?? []);
  const named = (role: PermissionRole) =>
    role.permissions
      .filter((permission) => grantable.includes(permission))
      .map((permission) => permissionLabel(permission))
      .join(", ") || "None";
  const [open, setOpen] = useState<PermissionRole | "new">();

  return (
    <>
      <DashboardPageHeader title="Permission roles" description="What the staff with a role may do.">
        <Button size="compact" onClick={() => setOpen("new")}>
          Add role
        </Button>
      </DashboardPageHeader>
      <Card>
        {roles.data === undefined ? (
          <DashboardLoadState error={roles.error} onRetry={() => void roles.refetch()} />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Role</TableHead>
                <TableHead>Permissions</TableHead>
                <TableHead aria-label="Actions" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {roles.data.map((role) => (
                <TableRow key={role.id}>
                  <TableCell className="font-medium">{role.name}</TableCell>
                  <TableCell>{named(role)}</TableCell>
                  <TableCell className="text-right">
                    {role.permissions.every((permission) => held.includes(permission)) ? (
                      <Button size="compact" variant="ghost" onClick={() => setOpen(role)}>
                        Edit
                      </Button>
                    ) : (
                      <span className="text-xs text-muted-foreground">Holds more than your role</span>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>
      {open === undefined ? null : (
        <DashboardRoleDialog {...(open === "new" ? {} : { role: open })} onClose={() => setOpen(undefined)} />
      )}
    </>
  );
}
