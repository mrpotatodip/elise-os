import { Link } from "@tanstack/react-router";
import { useState } from "react";

import type { PriceList } from "@repo/contracts";

import { Badge } from "#/components/ui/badge";
import { Button } from "#/components/ui/button";
import { Card } from "#/components/ui/card";
import { Menu } from "#/components/ui/menu";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "#/components/ui/table";

import { useDashboardPriceActions } from "../hooks/use-dashboard-price-actions.ts";
import { useDashboardPriceLists } from "../hooks/use-dashboard-prices.ts";
import { useDashboardToast } from "../hooks/use-dashboard-toast.ts";
import { useDashboardMay } from "../hooks/use-dashboard.ts";
import { listWhen } from "../utils/dashboard-list-when.ts";
import { DashboardConfirmDialog } from "./dashboard-confirm-dialog.tsx";
import { DashboardLoadState } from "./dashboard-load-state.tsx";
import { DashboardPageHeader } from "./dashboard-page-header.tsx";
import { DashboardPageLink } from "./dashboard-page-link.tsx";
import { DashboardPriceListDialog } from "./dashboard-price-list-dialog.tsx";

export function DashboardPriceLists() {
  const lists = useDashboardPriceLists();
  const mayEdit = useDashboardMay("price.manage");
  const { updateList } = useDashboardPriceActions();
  const toast = useDashboardToast();
  const [open, setOpen] = useState<PriceList | "new">();
  const [archiving, setArchiving] = useState<PriceList>();

  const setArchived = (list: PriceList, archived: boolean, undoable: boolean) =>
    updateList.mutate(
      { listId: list.id, body: { archived } },
      {
        onSuccess: () => {
          setArchiving(undefined);
          toast(
            archived ? `${list.name} archived` : `${list.name} restored`,
            undoable ? () => setArchived(list, !archived, false) : undefined,
          );
        },
      },
    );
  const actionsFor = (list: PriceList) => {
    const edit = { label: "Edit", onSelect: () => setOpen(list) };
    if (list.standard) return [edit];
    const archive = list.archived
      ? { label: "Unarchive", onSelect: () => setArchived(list, false, false) }
      : { label: "Archive", destructive: true, onSelect: () => setArchiving(list) };
    return [edit, archive];
  };

  return (
    <>
      <DashboardPageHeader title="Price lists" description="The higher priority wins when two lists apply.">
        <DashboardPageLink to="/dashboard/price-lists/channels">Channels</DashboardPageLink>
        <DashboardPageLink to="/dashboard/price-lists/check">Price check</DashboardPageLink>
        {mayEdit ? (
          <Button size="compact" onClick={() => setOpen("new")}>
            Add price list
          </Button>
        ) : null}
      </DashboardPageHeader>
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
                <TableRow key={list.id} className="relative">
                  <TableCell>
                    <Link
                      to="/dashboard/price-lists/$priceListId"
                      params={{ priceListId: list.id }}
                      className="font-medium underline-offset-4 after:absolute after:inset-0 hover:underline"
                    >
                      {list.name}
                    </Link>
                  </TableCell>
                  <TableCell className="tabular-nums">{list.priority}</TableCell>
                  <TableCell>{listWhen(list)}</TableCell>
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
                      <div className="relative z-10 flex justify-end">
                        <Menu label={`Actions for ${list.name}`} actions={actionsFor(list)} />
                      </div>
                    ) : null}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>
      {archiving === undefined ? null : (
        <DashboardConfirmDialog
          title={`Archive ${archiving.name}?`}
          description="The till stops using its prices. They are kept, and you can unarchive the list."
          action="Archive price list"
          pending={updateList.isPending}
          error={updateList.error}
          onConfirm={() => setArchived(archiving, true, true)}
          onClose={() => setArchiving(undefined)}
        />
      )}
      {open === undefined ? null : (
        <DashboardPriceListDialog {...(open === "new" ? {} : { list: open })} onClose={() => setOpen(undefined)} />
      )}
    </>
  );
}
