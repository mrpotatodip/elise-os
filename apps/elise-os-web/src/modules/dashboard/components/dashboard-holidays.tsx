import { useState } from "react";

import type { Holiday } from "@repo/contracts";

import { Alert } from "#/components/ui/alert";
import { Button } from "#/components/ui/button";
import { Card } from "#/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "#/components/ui/table";

import { useDashboardStoreDetail } from "../hooks/use-dashboard-shifts.ts";
import { useDashboardStoreSettingsActions } from "../hooks/use-dashboard-store-settings.ts";
import { useDashboardStore } from "../hooks/use-dashboard-store.ts";
import { useDashboardMe } from "../hooks/use-dashboard.ts";
import { dashboardProblem } from "../utils/dashboard-problems.ts";
import { DashboardHolidayDialog } from "./dashboard-holiday-dialog.tsx";
import { DashboardLoadState } from "./dashboard-load-state.tsx";
import { DashboardPageHeader } from "./dashboard-page-header.tsx";

const TITLE = "Holidays";

export function DashboardHolidays() {
  const store = useDashboardStore();
  if (store === null) return <DashboardPageHeader title={TITLE} description="Pick a store to see its holidays." />;
  return <StoreHolidays key={store.id} storeId={store.id} />;
}

function StoreHolidays({ storeId }: { readonly storeId: string }) {
  const store = useDashboardStoreDetail(storeId);
  const mayEdit = useDashboardMe().data?.permissions?.includes("store.manage") === true;
  const { removeHoliday } = useDashboardStoreSettingsActions();
  const [open, setOpen] = useState<Holiday | "new">();

  return (
    <>
      <DashboardPageHeader title={TITLE} description="Holiday price lists apply at this store on these dates.">
        {mayEdit ? (
          <Button size="compact" onClick={() => setOpen("new")}>
            Add holiday
          </Button>
        ) : null}
      </DashboardPageHeader>
      {removeHoliday.error === null ? null : <Alert>{dashboardProblem(removeHoliday.error)}</Alert>}
      <Card>
        {store.data === undefined ? (
          <DashboardLoadState error={store.error} onRetry={() => void store.refetch()} />
        ) : store.data.holidays.length === 0 ? (
          <p className="px-5 py-4 text-sm text-muted-foreground">No holidays yet.</p>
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
                <TableRow key={holiday.date}>
                  <TableCell className="tabular-nums">{holiday.date}</TableCell>
                  <TableCell>{holiday.name}</TableCell>
                  <TableCell>
                    {mayEdit ? (
                      <div className="flex justify-end gap-2">
                        <Button size="compact" variant="ghost" onClick={() => setOpen(holiday)}>
                          Rename
                        </Button>
                        <Button
                          size="compact"
                          variant="ghost"
                          disabled={removeHoliday.isPending}
                          onClick={() => removeHoliday.mutate({ storeId, date: holiday.date })}
                        >
                          Remove
                        </Button>
                      </div>
                    ) : null}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>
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
