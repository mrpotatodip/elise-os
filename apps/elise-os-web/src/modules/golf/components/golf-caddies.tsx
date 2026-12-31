import { useState } from "react";

import type { Caddie } from "@repo/contracts";

import { Alert } from "#/components/ui/alert";
import { Badge } from "#/components/ui/badge";
import { Button } from "#/components/ui/button";
import { Card } from "#/components/ui/card";
import { Menu } from "#/components/ui/menu";
import { DataTable } from "#/components/ui/data-table";
import { dataTableColumns } from "#/lib/data-table";
import {
  DashboardConfirmDialog,
  DashboardEmpty,
  DashboardLoadState,
  DashboardPageHeader,
  dashboardProblem,
  useDashboardToast,
} from "#/modules/dashboard";

import { useGolfCaddieActions, useGolfCaddies } from "../hooks/use-golf-caddies.ts";
import { GolfCaddieDialog } from "./golf-caddie-dialog.tsx";

export type GolfCaddiesProps = { readonly send: typeof fetch };

type CaddieRow = {
  readonly caddie: Caddie;
  readonly onOpen: (caddie: Caddie) => void;
  readonly onEnd: (caddie: Caddie) => void;
};

function CaddieActions({ caddie, onOpen, onEnd }: CaddieRow) {
  return (
    <div className="relative z-10 flex justify-end">
      <Menu
        label={`Actions for ${caddie.name}`}
        actions={[
          { label: "Edit", onSelect: () => onOpen(caddie) },
          ...(caddie.status === "active" ? [{ label: "End", destructive: true, onSelect: () => onEnd(caddie) }] : []),
        ]}
      />
    </div>
  );
}

const column = dataTableColumns<CaddieRow>();
const COLUMNS = column.columns([
  column.display({
    id: "number",
    header: "Number",
    meta: { cell: "tabular-nums" },
    cell: ({ row }) => row.original.caddie.number,
  }),
  column.display({
    id: "name",
    header: "Name",
    cell: ({ row }) => (
      <button
        type="button"
        aria-label={row.original.caddie.name}
        className="font-medium after:absolute after:inset-0 focus-visible:outline-2 focus-visible:outline-ring"
        onClick={() => row.original.onOpen(row.original.caddie)}
      >
        {row.original.caddie.name}
      </button>
    ),
  }),
  column.display({
    id: "status",
    header: "Status",
    cell: ({ row }) => (
      <Badge status variant={row.original.caddie.status === "active" ? "success" : "neutral"}>
        {row.original.caddie.status === "active" ? "Active" : "Ended"}
      </Badge>
    ),
  }),
  column.display({
    id: "actions",
    header: () => <span className="sr-only">Actions</span>,
    cell: ({ row }) => <CaddieActions {...row.original} />,
  }),
]);

export function GolfCaddies({ send }: GolfCaddiesProps) {
  const caddies = useGolfCaddies(send);
  const { changeCaddie } = useGolfCaddieActions(send);
  const toast = useDashboardToast();
  const [open, setOpen] = useState<Caddie | "new">();
  const [ending, setEnding] = useState<Caddie>();

  const setStatus = (caddie: Caddie, status: Caddie["status"], undoable: boolean) =>
    changeCaddie.mutate(
      { caddieId: caddie.id, change: { status } },
      {
        onSuccess: () => {
          setEnding(undefined);
          const undo = () => setStatus(caddie, status === "ended" ? "active" : "ended", false);
          toast(status === "ended" ? `${caddie.name} ended` : `${caddie.name} is active`, undoable ? undo : undefined);
        },
      },
    );

  return (
    <>
      <DashboardPageHeader title="Caddies" description="Staff pick a round's caddie from the active ones.">
        <Button onClick={() => setOpen("new")}>Add caddie</Button>
      </DashboardPageHeader>
      {changeCaddie.error === null || ending !== undefined ? null : (
        <Alert variant="destructive">{dashboardProblem(changeCaddie.error)}</Alert>
      )}
      <Card>
        {caddies.data === undefined ? (
          <DashboardLoadState error={caddies.error} onRetry={() => void caddies.refetch()} />
        ) : caddies.data.length === 0 ? (
          <DashboardEmpty title="No caddies yet." hint="Add the first caddie so staff can pick one for a round." />
        ) : (
          <DataTable
            columns={COLUMNS}
            data={caddies.data.map((caddie) => ({ caddie, onOpen: setOpen, onEnd: setEnding }))}
            rowId={(row) => row.caddie.id}
            rowClassName={() => "relative"}
          />
        )}
      </Card>
      {ending === undefined ? null : (
        <DashboardConfirmDialog
          title={`End ${ending.name}?`}
          description={`Staff can no longer pick caddie ${ending.number} for a round. Past rounds keep them, and you can make them active again.`}
          action="End caddie"
          pending={changeCaddie.isPending}
          error={changeCaddie.error}
          onConfirm={() => setStatus(ending, "ended", true)}
          onClose={() => setEnding(undefined)}
        />
      )}
      {open === undefined ? null : (
        <GolfCaddieDialog
          send={send}
          {...(open === "new" ? {} : { caddie: open })}
          onClose={() => setOpen(undefined)}
        />
      )}
    </>
  );
}
