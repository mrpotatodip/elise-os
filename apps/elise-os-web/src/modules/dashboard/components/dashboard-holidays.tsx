import { useState } from "react";

import type { Holiday } from "@repo/contracts";

import { Alert } from "#/components/ui/alert";
import { Button } from "#/components/ui/button";
import { Card } from "#/components/ui/card";
import { DataTable } from "#/components/ui/data-table";
import { Menu } from "#/components/ui/menu";
import { dataTableColumns } from "#/lib/data-table";

import { useDashboardStoreDetail } from "../hooks/use-dashboard-shifts.ts";
import { useDashboardStoreSettingsActions } from "../hooks/use-dashboard-store-settings.ts";
import { useDashboardStore } from "../hooks/use-dashboard-store.ts";
import { useDashboardToast } from "../hooks/use-dashboard-toast.ts";
import { useDashboardMay } from "../hooks/use-dashboard.ts";
import { formatDate } from "../utils/dashboard-moments.ts";
import { dashboardProblem } from "../utils/dashboard-problems.ts";
import { DashboardConfirmDialog } from "./dashboard-confirm-dialog.tsx";
import { DashboardEmpty } from "./dashboard-empty.tsx";
import { DashboardHolidayDialog } from "./dashboard-holiday-dialog.tsx";
import { DashboardLoadState } from "./dashboard-load-state.tsx";
import { DashboardNoStore } from "./dashboard-no-store.tsx";
import { DashboardPageHeader } from "./dashboard-page-header.tsx";

const TITLE = "Holidays";

type HolidayRow = {
  readonly holiday: Holiday;
  // -----
  // Undefined for someone who may not change the store.
  // -----
  readonly onRename: ((holiday: Holiday) => void) | undefined;
  readonly onRemove: (holiday: Holiday) => void;
};

function HolidayName({ holiday, onRename }: HolidayRow) {
  if (onRename === undefined) return holiday.name;
  return (
    <button
      type="button"
      aria-label={`Rename ${holiday.name}`}
      className="font-medium after:absolute after:inset-0 focus-visible:outline-2 focus-visible:outline-ring"
      onClick={() => onRename(holiday)}
    >
      {holiday.name}
    </button>
  );
}

function HolidayActions({ holiday, onRename, onRemove }: HolidayRow) {
  if (onRename === undefined) return null;
  return (
    <div className="relative z-10 flex justify-end">
      <Menu
        label={`Actions for ${holiday.name}`}
        actions={[
          { label: "Rename", onSelect: () => onRename(holiday) },
          { label: "Remove", destructive: true, onSelect: () => onRemove(holiday) },
        ]}
      />
    </div>
  );
}

const column = dataTableColumns<HolidayRow>();
const COLUMNS = column.columns([
  column.display({
    id: "date",
    header: "Date",
    meta: { cell: "whitespace-nowrap tabular-nums" },
    cell: ({ row }) => formatDate(row.original.holiday.date),
  }),
  column.display({ id: "name", header: "Holiday", cell: ({ row }) => <HolidayName {...row.original} /> }),
  column.display({
    id: "actions",
    header: () => <span className="sr-only">Actions</span>,
    cell: ({ row }) => <HolidayActions {...row.original} />,
  }),
]);

export function DashboardHolidays() {
  const store = useDashboardStore();
  if (store === null) return <DashboardNoStore title={TITLE} hint="Pick a store to see its holidays." />;
  return <StoreHolidays key={store.id} storeId={store.id} />;
}

function StoreHolidays({ storeId }: { readonly storeId: string }) {
  const store = useDashboardStoreDetail(storeId);
  const mayEdit = useDashboardMay("store.manage");
  const { removeHoliday } = useDashboardStoreSettingsActions();
  const [open, setOpen] = useState<Holiday | "new">();
  const [removing, setRemoving] = useState<Holiday>();
  const { setHoliday } = useDashboardStoreSettingsActions();
  const toast = useDashboardToast();
  const remove = (holiday: Holiday) =>
    removeHoliday.mutate(
      { storeId, date: holiday.date },
      {
        onSuccess: () => {
          setRemoving(undefined);
          toast(`${holiday.name} removed`, () => setHoliday.mutate({ storeId, holiday }));
        },
      },
    );

  return (
    <>
      <DashboardPageHeader title={TITLE} description="Holiday price lists apply at this store on these dates.">
        {mayEdit ? <Button onClick={() => setOpen("new")}>Add holiday</Button> : null}
      </DashboardPageHeader>
      {setHoliday.error === null ? null : <Alert variant="destructive">{dashboardProblem(setHoliday.error)}</Alert>}
      <Card>
        {store.data === undefined ? (
          <DashboardLoadState error={store.error} onRetry={() => void store.refetch()} />
        ) : store.data.holidays.length === 0 ? (
          <DashboardEmpty title="No holidays yet." hint="Add the dates on which holiday price lists apply." />
        ) : (
          <DataTable
            columns={COLUMNS}
            data={store.data.holidays.map((holiday) => ({
              holiday,
              onRename: mayEdit ? setOpen : undefined,
              onRemove: setRemoving,
            }))}
            rowId={(row) => row.holiday.date}
            rowClassName={() => "relative"}
          />
        )}
      </Card>
      {removing === undefined ? null : (
        <DashboardConfirmDialog
          title={`Remove ${removing.name}?`}
          description={`${formatDate(removing.date)} becomes an ordinary day at this store: holiday price lists stop applying on it.`}
          action="Remove holiday"
          pending={removeHoliday.isPending}
          error={removeHoliday.error}
          onConfirm={() => remove(removing)}
          onClose={() => setRemoving(undefined)}
        />
      )}
      {open === undefined ? null : (
        <DashboardHolidayDialog
          storeId={storeId}
          {...(open === "new" ? {} : { holiday: open })}
          onClose={() => setOpen(undefined)}
        />
      )}
    </>
  );
}
