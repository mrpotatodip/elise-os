import { Link } from "@tanstack/react-router";
import { useState } from "react";

import type { PriceList } from "@repo/contracts";

import { Badge } from "#/components/ui/badge";
import { Button } from "#/components/ui/button";
import { Card } from "#/components/ui/card";
import { DataTable } from "#/components/ui/data-table";
import { Menu, type MenuAction } from "#/components/ui/menu";
import { dataTableColumns } from "#/lib/data-table";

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

type PriceListRow = { readonly list: PriceList; readonly actions: readonly MenuAction[] | undefined };

function Status({ list }: { readonly list: PriceList }) {
  if (list.archived) {
    return (
      <Badge status variant="warning">
        Archived
      </Badge>
    );
  }
  return (
    <Badge status variant={list.active ? "success" : "neutral"}>
      {list.active ? "Active" : "Inactive"}
    </Badge>
  );
}

const column = dataTableColumns<PriceListRow>();
const COLUMNS = column.columns([
  column.display({
    id: "name",
    header: "Price list",
    cell: ({ row }) => (
      <Link
        to="/dashboard/price-lists/$priceListId"
        params={{ priceListId: row.original.list.id }}
        className="font-medium underline-offset-4 after:absolute after:inset-0 hover:underline"
      >
        {row.original.list.name}
      </Link>
    ),
  }),
  column.display({
    id: "priority",
    header: "Priority",
    meta: { cell: "tabular-nums" },
    cell: ({ row }) => row.original.list.priority,
  }),
  column.display({ id: "applies", header: "Applies", cell: ({ row }) => listWhen(row.original.list) }),
  column.display({ id: "status", header: "Status", cell: ({ row }) => <Status list={row.original.list} /> }),
  column.display({
    id: "actions",
    header: () => <span className="sr-only">Actions</span>,
    cell: ({ row }) =>
      row.original.actions === undefined ? null : (
        <div className="relative z-10 flex justify-end">
          <Menu label={`Actions for ${row.original.list.name}`} actions={row.original.actions} />
        </div>
      ),
  }),
]);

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
        {mayEdit ? <Button onClick={() => setOpen("new")}>Add price list</Button> : null}
      </DashboardPageHeader>
      <Card>
        {lists.data === undefined ? (
          <DashboardLoadState error={lists.error} onRetry={() => void lists.refetch()} />
        ) : (
          <DataTable
            columns={COLUMNS}
            data={lists.data.map((list) => ({ list, actions: mayEdit ? actionsFor(list) : undefined }))}
            rowId={(row) => row.list.id}
            rowClassName={() => "relative"}
          />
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
