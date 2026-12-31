import { Badge } from "#/components/ui/badge";

import { permissionAreas } from "../utils/dashboard-permission-areas.ts";

export type DashboardRoleAccessProps = {
  readonly permissions: readonly string[];
  readonly grantable: readonly string[];
};

// -----
// "All permissions", or how many of them and in which areas.
// -----
export function DashboardRoleAccess({ permissions, grantable }: DashboardRoleAccessProps) {
  const held = permissions.filter((permission) => grantable.includes(permission));
  if (held.length === grantable.length) return <Badge variant="success">All permissions</Badge>;
  if (held.length === 0) return <span className="text-muted-foreground">None</span>;
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="mr-1 whitespace-nowrap font-medium tabular-nums">
        {held.length} of {grantable.length}
      </span>
      {permissionAreas(held).map(([area, inArea]) => (
        <Badge key={area} variant="neutral">
          {area}
          {inArea.length > 1 ? ` ${inArea.length}` : ""}
        </Badge>
      ))}
    </div>
  );
}
