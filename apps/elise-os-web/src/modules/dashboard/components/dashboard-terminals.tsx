import { useState } from "react";

import type { StoreListItem, TerminalListItem } from "@repo/contracts";

import { Badge } from "#/components/ui/badge";
import { Button } from "#/components/ui/button";
import { Card } from "#/components/ui/card";
import { DataTable } from "#/components/ui/data-table";
import { dataTableColumns } from "#/lib/data-table";

import { useDashboardStore } from "../hooks/use-dashboard-store.ts";
import { useDashboardTerminals } from "../hooks/use-dashboard-terminals.ts";
import { DashboardEmpty } from "./dashboard-empty.tsx";
import { DashboardLoadState } from "./dashboard-load-state.tsx";
import { DashboardNoStore } from "./dashboard-no-store.tsx";
import { DashboardPageHeader } from "./dashboard-page-header.tsx";
import { DashboardTerminalDialog } from "./dashboard-terminal-dialog.tsx";
import { DashboardTerminalRevokeDialog } from "./dashboard-terminal-revoke-dialog.tsx";

export function DashboardTerminals() {
  const store = useDashboardStore();
  if (store === null) return <DashboardNoStore title="Terminals" hint="No store to show yet." />;
  return <StoreTerminals key={store.id} store={store} />;
}

const STATUS = {
  paired: { label: "Paired", variant: "success" },
  unpaired: { label: "Not paired", variant: "warning" },
  revoked: { label: "Revoked", variant: "neutral" },
} as const;

type TerminalRow = {
  readonly terminal: TerminalListItem;
  readonly onRevoke: (terminal: TerminalListItem) => void;
};

const column = dataTableColumns<TerminalRow>();
const COLUMNS = column.columns([
  column.display({
    id: "code",
    header: "Code",
    meta: { cell: "font-medium" },
    cell: ({ row }) => row.original.terminal.code,
  }),
  column.display({
    id: "status",
    header: "Status",
    cell: ({ row }) => (
      <Badge status variant={STATUS[row.original.terminal.status].variant}>
        {STATUS[row.original.terminal.status].label}
      </Badge>
    ),
  }),
  column.display({
    id: "actions",
    header: () => <span className="sr-only">Actions</span>,
    meta: { cell: "text-right" },
    cell: ({ row }) =>
      row.original.terminal.status === "revoked" ? null : (
        <Button variant="ghost" onClick={() => row.original.onRevoke(row.original.terminal)}>
          Revoke
        </Button>
      ),
  }),
]);

function StoreTerminals({ store }: { readonly store: StoreListItem }) {
  const terminals = useDashboardTerminals(store.id);
  const [adding, setAdding] = useState(false);
  const [revoking, setRevoking] = useState<TerminalListItem>();

  return (
    <>
      <DashboardPageHeader title="Terminals" description={`The tablets that sell at ${store.name}.`}>
        <Button onClick={() => setAdding(true)}>Add terminal</Button>
      </DashboardPageHeader>
      <Card>
        {terminals.data === undefined ? (
          <DashboardLoadState error={terminals.error} onRetry={() => void terminals.refetch()} />
        ) : terminals.data.length === 0 ? (
          <DashboardEmpty title="This store has no terminal yet." hint="Add one, then pair a tablet with it." />
        ) : (
          <DataTable
            columns={COLUMNS}
            data={terminals.data.map((terminal) => ({ terminal, onRevoke: setRevoking }))}
            rowId={(row) => row.terminal.id}
          />
        )}
      </Card>
      {adding ? <DashboardTerminalDialog store={store} onClose={() => setAdding(false)} /> : null}
      {revoking === undefined ? null : (
        <DashboardTerminalRevokeDialog store={store} terminal={revoking} onClose={() => setRevoking(undefined)} />
      )}
    </>
  );
}
