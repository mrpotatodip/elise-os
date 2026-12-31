import { useState } from "react";

import type { PermissionRole } from "@repo/contracts";
import { grantablePermissions } from "@repo/modules";

import { Button } from "#/components/ui/button";
import { Card } from "#/components/ui/card";
import { DataTable } from "#/components/ui/data-table";
import { dataTableColumns } from "#/lib/data-table";

import { useDashboardRoles } from "../hooks/use-dashboard-roles.ts";
import { useDashboardMe } from "../hooks/use-dashboard.ts";
import { DashboardLoadState } from "./dashboard-load-state.tsx";
import { DashboardPageHeader } from "./dashboard-page-header.tsx";
import { DashboardRoleAccess } from "./dashboard-role-access.tsx";
import { DashboardRoleDialog } from "./dashboard-role-dialog.tsx";

type RoleRow = {
  readonly role: PermissionRole;
  readonly grantable: ReturnType<typeof grantablePermissions>;
  // -----
  // Undefined for a role that holds more than the signed-in one.
  // -----
  readonly onEdit: ((role: PermissionRole) => void) | undefined;
};

function RoleAction({ role, onEdit }: RoleRow) {
  if (onEdit === undefined) return <span className="text-xs text-muted-foreground">Holds more than your role</span>;
  return (
    <Button variant="ghost" className="after:absolute after:inset-0" onClick={() => onEdit(role)}>
      Edit
    </Button>
  );
}

const column = dataTableColumns<RoleRow>();
const COLUMNS = column.columns([
  column.display({
    id: "name",
    header: "Role",
    meta: { cell: "whitespace-nowrap font-medium" },
    cell: ({ row }) => row.original.role.name,
  }),
  column.display({
    id: "permissions",
    header: "Permissions",
    cell: ({ row }) => (
      <DashboardRoleAccess permissions={row.original.role.permissions} grantable={row.original.grantable} />
    ),
  }),
  column.display({
    id: "actions",
    header: () => <span className="sr-only">Actions</span>,
    meta: { cell: "whitespace-nowrap text-right" },
    cell: ({ row }) => <RoleAction {...row.original} />,
  }),
]);

export function DashboardRoles() {
  const roles = useDashboardRoles();
  const me = useDashboardMe().data;
  const held = me?.permissions ?? [];
  // -----
  // A module that is off shows none of its permissions. The role keeps them.
  // -----
  const grantable = grantablePermissions(me?.modules ?? []);
  const [open, setOpen] = useState<PermissionRole | "new">();

  return (
    <>
      <DashboardPageHeader title="Permission roles" description="What the staff with a role may do.">
        <Button onClick={() => setOpen("new")}>Add role</Button>
      </DashboardPageHeader>
      <Card>
        {roles.data === undefined ? (
          <DashboardLoadState error={roles.error} onRetry={() => void roles.refetch()} />
        ) : (
          <DataTable
            columns={COLUMNS}
            data={roles.data.map((role) => ({
              role,
              grantable,
              onEdit: role.permissions.every((permission) => held.includes(permission)) ? setOpen : undefined,
            }))}
            rowId={(row) => row.role.id}
            rowClassName={() => "relative"}
          />
        )}
      </Card>
      {open === undefined ? null : (
        <DashboardRoleDialog {...(open === "new" ? {} : { role: open })} onClose={() => setOpen(undefined)} />
      )}
    </>
  );
}
