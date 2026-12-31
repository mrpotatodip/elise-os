import type { StaffListItem, StoreListItem } from "@repo/contracts";

import { Badge } from "#/components/ui/badge";
import { Button } from "#/components/ui/button";
import { Menu } from "#/components/ui/menu";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "#/components/ui/table";

export type DashboardStaffTask = "access" | "pin" | "invite" | "end";

export type DashboardStaffTableProps = {
  readonly staff: readonly StaffListItem[];
  readonly stores: readonly StoreListItem[];
  readonly ownName: string | undefined;
  readonly unlocking: boolean;
  readonly onTask: (task: DashboardStaffTask, staff: StaffListItem) => void;
  readonly onUnlock: (staffId: string) => void;
};

export function DashboardStaffTable(props: DashboardStaffTableProps) {
  const { staff, stores, ownName, unlocking, onTask, onUnlock } = props;
  const storeNames = (storeIds: string[] | null) =>
    storeIds === null
      ? "All stores"
      : storeIds.map((id) => stores.find((store) => store.id === id)?.name ?? "…").join(", ");
  const actionsFor = (each: StaffListItem) => {
    const actions = [
      { label: "Edit role or stores", onSelect: () => onTask("access", each) },
      { label: "Set PIN", onSelect: () => onTask("pin", each) },
      { label: "Invite to the dashboard", onSelect: () => onTask("invite", each) },
    ];
    // -----
    // The API names no staff id for the signed-in login, so the name is what
    // tells their own row apart.
    // -----
    if (each.name === ownName) return actions;
    return [...actions, { label: "End staff role", destructive: true, onSelect: () => onTask("end", each) }];
  };
  const locked = staff.some((each) => each.status !== "ended" && each.pinLocked);
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Name</TableHead>
          <TableHead>Role</TableHead>
          <TableHead>Stores</TableHead>
          <TableHead>Status</TableHead>
          {locked ? <TableHead>PIN</TableHead> : null}
          <TableHead>
            <span className="sr-only">Actions</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {staff.map((each) => (
          <TableRow key={each.id} className="relative">
            <TableCell className="font-medium">
              {each.status === "ended" ? (
                each.name
              ) : (
                <button
                  type="button"
                  aria-label={`Edit ${each.name}`}
                  className="font-medium after:absolute after:inset-0 focus-visible:outline-2 focus-visible:outline-ring"
                  onClick={() => onTask("access", each)}
                >
                  {each.name}
                </button>
              )}
            </TableCell>
            <TableCell>{each.roleName}</TableCell>
            <TableCell>{storeNames(each.storeIds)}</TableCell>
            <TableCell>
              <Badge variant={each.status === "active" ? "success" : "neutral"}>
                {each.status === "active" ? "Active" : "Ended"}
              </Badge>
            </TableCell>
            {locked ? (
              <TableCell>
                {each.status !== "ended" && each.pinLocked ? <Badge variant="destructive">Locked</Badge> : null}
              </TableCell>
            ) : null}
            <TableCell>
              {each.status === "ended" ? null : (
                <div className="relative z-10 flex items-center justify-end gap-2">
                  {each.pinLocked ? (
                    <Button size="compact" disabled={unlocking} onClick={() => onUnlock(each.id)}>
                      Unlock
                    </Button>
                  ) : null}
                  <Menu label={`Actions for ${each.name}`} actions={actionsFor(each)} />
                </div>
              )}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
