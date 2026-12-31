import type { StaffListItem, StoreListItem } from "@repo/contracts";

import { Badge } from "#/components/ui/badge";
import { Button } from "#/components/ui/button";
import { DataTable } from "#/components/ui/data-table";
import { Menu, type MenuAction } from "#/components/ui/menu";
import { dataTableColumns } from "#/lib/data-table";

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
    <DataTable
      columns={locked ? COLUMNS : COLUMNS.filter((each) => each.id !== "pin")}
      data={staff.map((each) => ({
        staff: each,
        stores: storeNames(each.storeIds),
        actions: actionsFor(each),
        unlocking,
        onTask,
        onUnlock,
      }))}
      rowId={(row) => row.staff.id}
      rowClassName={() => "relative"}
    />
  );
}

type StaffRow = {
  readonly staff: StaffListItem;
  readonly stores: string;
  readonly actions: readonly MenuAction[];
  readonly unlocking: boolean;
  readonly onTask: DashboardStaffTableProps["onTask"];
  readonly onUnlock: DashboardStaffTableProps["onUnlock"];
};

function StaffName({ staff, onTask }: StaffRow) {
  if (staff.status === "ended") return staff.name;
  return (
    <button
      type="button"
      aria-label={`Edit ${staff.name}`}
      className="font-medium after:absolute after:inset-0 focus-visible:outline-2 focus-visible:outline-ring"
      onClick={() => onTask("access", staff)}
    >
      {staff.name}
    </button>
  );
}

function StaffActions({ staff, actions, unlocking, onUnlock }: StaffRow) {
  if (staff.status === "ended") return null;
  return (
    <div className="relative z-10 flex items-center justify-end gap-2">
      {staff.pinLocked ? (
        <Button disabled={unlocking} onClick={() => onUnlock(staff.id)}>
          Unlock
        </Button>
      ) : null}
      <Menu label={`Actions for ${staff.name}`} actions={actions} />
    </div>
  );
}

const column = dataTableColumns<StaffRow>();
const COLUMNS = column.columns([
  column.display({
    id: "name",
    header: "Name",
    meta: { cell: "font-medium" },
    cell: ({ row }) => <StaffName {...row.original} />,
  }),
  column.display({ id: "role", header: "Role", cell: ({ row }) => row.original.staff.roleName }),
  column.display({ id: "stores", header: "Stores", cell: ({ row }) => row.original.stores }),
  column.display({
    id: "status",
    header: "Status",
    cell: ({ row }) => (
      <Badge status variant={row.original.staff.status === "active" ? "success" : "neutral"}>
        {row.original.staff.status === "active" ? "Active" : "Ended"}
      </Badge>
    ),
  }),
  column.display({
    id: "pin",
    header: "PIN",
    cell: ({ row: { original } }) =>
      original.staff.status !== "ended" && original.staff.pinLocked ? (
        <Badge status variant="destructive">
          Locked
        </Badge>
      ) : null,
  }),
  column.display({
    id: "actions",
    header: () => <span className="sr-only">Actions</span>,
    cell: ({ row }) => <StaffActions {...row.original} />,
  }),
]);
