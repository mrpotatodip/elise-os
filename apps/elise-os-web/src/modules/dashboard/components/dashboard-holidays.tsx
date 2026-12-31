import { useState } from "react";

import type { Holiday } from "@repo/contracts";

import { Alert } from "#/components/ui/alert";
import { Button } from "#/components/ui/button";
import { Card } from "#/components/ui/card";
import { Menu } from "#/components/ui/menu";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "#/components/ui/table";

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
        {mayEdit ? (
          <Button size="compact" onClick={() => setOpen("new")}>
            Add holiday
          </Button>
        ) : null}
      </DashboardPageHeader>
      {setHoliday.error === null ? null : <Alert>{dashboardProblem(setHoliday.error)}</Alert>}
      <Card>
        {store.data === undefined ? (
          <DashboardLoadState error={store.error} onRetry={() => void store.refetch()} />
        ) : store.data.holidays.length === 0 ? (
          <DashboardEmpty title="No holidays yet." />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Holiday</TableHead>
                <TableHead aria-label="Actions" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {store.data.holidays.map((holiday) => (
                <TableRow key={holiday.date} className="relative">
                  <TableCell className="whitespace-nowrap tabular-nums">{formatDate(holiday.date)}</TableCell>
                  <TableCell>
                    {mayEdit ? (
                      <button
                        type="button"
                        aria-label={`Rename ${holiday.name}`}
                        className="font-medium after:absolute after:inset-0 focus-visible:outline-2 focus-visible:outline-ring"
                        onClick={() => setOpen(holiday)}
                      >
                        {holiday.name}
                      </button>
                    ) : (
                      holiday.name
                    )}
                  </TableCell>
                  <TableCell>
                    {mayEdit ? (
                      <div className="relative z-10 flex justify-end">
                        <Menu
                          label={`Actions for ${holiday.name}`}
                          actions={[
                            { label: "Rename", onSelect: () => setOpen(holiday) },
                            { label: "Remove", destructive: true, onSelect: () => setRemoving(holiday) },
                          ]}
                        />
                      </div>
                    ) : null}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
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
