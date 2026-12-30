import type { StaffListItem, StoreListItem } from "@repo/contracts";

import { Badge } from "#/components/ui/badge";
import { Button } from "#/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "#/components/ui/table";

export type DashboardStaffTask = "access" | "pin" | "invite" | "end";

export type DashboardStaffTableProps = {
  readonly staff: readonly StaffListItem[];
  readonly stores: readonly StoreListItem[];
  readonly unlocking: boolean;
  readonly onTask: (task: DashboardStaffTask, staff: StaffListItem) => void;
  readonly onUnlock: (staffId: string) => void;
};

export function DashboardStaffTable({ staff, stores, unlocking, onTask, onUnlock }: DashboardStaffTableProps) {
  const storeNames = (storeIds: string[] | null) =>
    storeIds === null
      ? "All stores"
      : storeIds.map((id) => stores.find((store) => store.id === id)?.name ?? "…").join(", ");
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Name</TableHead>
          <TableHead>Role</TableHead>
          <TableHead>Stores</TableHead>
          <TableHead>Status</TableHead>
          <TableHead>PIN</TableHead>
          <TableHead>
            <span className="sr-only">Actions</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {staff.map((each) => (
          <TableRow key={each.id}>
            <TableCell className="font-medium">{each.name}</TableCell>
            <TableCell>{each.roleName}</TableCell>
            <TableCell>{storeNames(each.storeIds)}</TableCell>
            <TableCell>
              <Badge variant={each.status === "active" ? "success" : "neutral"}>
                {each.status === "active" ? "Active" : "Ended"}
              </Badge>
            </TableCell>
            <TableCell>{each.pinLocked ? <Badge variant="destructive">Locked</Badge> : "—"}</TableCell>
            <TableCell>
              {each.status === "ended" ? null : (
                <div className="flex flex-wrap justify-end gap-2">
                  {each.pinLocked ? (
                    <Button size="compact" disabled={unlocking} onClick={() => onUnlock(each.id)}>
                      Unlock
                    </Button>
                  ) : null}
                  <Button variant="secondary" size="compact" onClick={() => onTask("access", each)}>
                    Edit
                  </Button>
                  <Button variant="secondary" size="compact" onClick={() => onTask("pin", each)}>
                    Set PIN
                  </Button>
                  <Button variant="secondary" size="compact" onClick={() => onTask("invite", each)}>
                    Invite
                  </Button>
                  <Button variant="ghost" size="compact" onClick={() => onTask("end", each)}>
                    End
                  </Button>
                </div>
              )}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
