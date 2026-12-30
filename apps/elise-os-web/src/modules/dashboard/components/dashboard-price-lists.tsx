import { Link } from "@tanstack/react-router";
import { useState } from "react";

import type { PriceList } from "@repo/contracts";

import { Alert } from "#/components/ui/alert";
import { Badge } from "#/components/ui/badge";
import { Button } from "#/components/ui/button";
import { Card } from "#/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "#/components/ui/table";

import { useDashboardPriceActions } from "../hooks/use-dashboard-price-actions.ts";
import { useDashboardPriceLists } from "../hooks/use-dashboard-prices.ts";
import { useDashboardMay } from "../hooks/use-dashboard.ts";
import { dashboardProblem } from "../utils/dashboard-problems.ts";
import { timeOf } from "../utils/dashboard-time.ts";
import { DashboardLoadState } from "./dashboard-load-state.tsx";
import { DashboardPageHeader } from "./dashboard-page-header.tsx";
import { DashboardPriceListDialog } from "./dashboard-price-list-dialog.tsx";

const appliesWhen = (list: PriceList) => {
  if (list.standard) return "Always";
  const dates =
    list.validFrom === null && list.validTo === null ? [] : [`${list.validFrom ?? "…"} to ${list.validTo ?? "…"}`];
  const days = list.days.length === 8 ? [] : [list.days.join(", ")];
  const window = list.window === null ? [] : [`${timeOf(list.window.start)} to ${timeOf(list.window.end)}`];
  return [...dates, ...days, ...window].join(" · ") || "Every day";
};

export function DashboardPriceLists() {
  const lists = useDashboardPriceLists();
  const mayEdit = useDashboardMay("price.manage");
  const { updateList } = useDashboardPriceActions();
  const [open, setOpen] = useState<PriceList | "new">();

  return (
    <>
      <DashboardPageHeader title="Price lists" description="The higher priority wins when two lists apply.">
        <Link to="/dashboard/price-lists/channels" className="text-sm font-medium underline-offset-4 hover:underline">
          Channels
        </Link>
        <Link to="/dashboard/price-lists/check" className="text-sm font-medium underline-offset-4 hover:underline">
          Price check
        </Link>
        {mayEdit ? (
          <Button size="compact" onClick={() => setOpen("new")}>
            Add price list
          </Button>
        ) : null}
      </DashboardPageHeader>
      {updateList.error === null ? null : <Alert>{dashboardProblem(updateList.error)}</Alert>}
      <Card>
        {lists.data === undefined ? (
          <DashboardLoadState error={lists.error} onRetry={() => void lists.refetch()} />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Price list</TableHead>
                <TableHead>Priority</TableHead>
                <TableHead>Applies</TableHead>
                <TableHead>Status</TableHead>
                <TableHead aria-label="Actions" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {lists.data.map((list) => (
                <TableRow key={list.id}>
                  <TableCell>
                    <Link
                      to="/dashboard/price-lists/$priceListId"
                      params={{ priceListId: list.id }}
                      className="font-medium underline-offset-4 hover:underline"
                    >
                      {list.name}
                    </Link>
                  </TableCell>
                  <TableCell className="tabular-nums">{list.priority}</TableCell>
                  <TableCell>{appliesWhen(list)}</TableCell>
                  <TableCell>
                    {list.archived ? (
                      <Badge variant="warning">Archived</Badge>
                    ) : list.active ? (
                      <Badge variant="success">Active</Badge>
                    ) : (
                      <Badge>Inactive</Badge>
                    )}
                  </TableCell>
                  <TableCell>
                    {mayEdit ? (
                      <div className="flex justify-end gap-2">
                        <Button size="compact" variant="ghost" onClick={() => setOpen(list)}>
                          Edit
                        </Button>
                        {list.standard ? null : (
                          <Button
                            size="compact"
                            variant="ghost"
                            disabled={updateList.isPending}
                            onClick={() => updateList.mutate({ listId: list.id, body: { archived: !list.archived } })}
                          >
                            {list.archived ? "Unarchive" : "Archive"}
                          </Button>
                        )}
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
        <DashboardPriceListDialog {...(open === "new" ? {} : { list: open })} onClose={() => setOpen(undefined)} />
      )}
    </>
  );
}
