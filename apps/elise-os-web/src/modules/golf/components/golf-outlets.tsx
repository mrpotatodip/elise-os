import { useState } from "react";

import type { StoreOutlets } from "@repo/contracts";

import { Alert } from "#/components/ui/alert";
import { Button } from "#/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "#/components/ui/card";
import { DataTable } from "#/components/ui/data-table";
import { Select } from "#/components/ui/select";
import { dataTableColumns } from "#/lib/data-table";
import {
  DashboardEmpty,
  DashboardLoadState,
  DashboardNoStore,
  DashboardPageHeader,
  useDashboardStore,
} from "#/modules/dashboard";

import { useGolfActions, useGolfOutlets } from "../hooks/use-golf-outlets.ts";
import { GolfOutletForm } from "./golf-outlet-form.tsx";

export type GolfOutletsProps = { readonly send: typeof fetch };

const TITLE = "Outlets";

export function GolfOutlets({ send }: GolfOutletsProps) {
  const store = useDashboardStore();
  if (store === null) return <DashboardNoStore title={TITLE} hint="Pick a store to see its outlets." />;
  return <GolfStoreOutlets key={store.id} send={send} storeId={store.id} />;
}

function GolfStoreOutlets({ send, storeId }: GolfOutletsProps & { readonly storeId: string }) {
  const read = useGolfOutlets(send, storeId);
  const { addOutlet, assignTerminal } = useGolfActions(send, storeId);
  const [adding, setAdding] = useState(false);

  return (
    <>
      <DashboardPageHeader
        title={TITLE}
        description="The terminals that make up each place that sells, such as a tee house."
      >
        <Button onClick={() => setAdding(true)}>Add outlet</Button>
      </DashboardPageHeader>
      {assignTerminal.error === null ? null : <Alert>{assignTerminal.error.message}</Alert>}
      {read.data === undefined ? (
        <DashboardLoadState error={read.error} onRetry={() => void read.refetch()} />
      ) : (
        <Sections
          data={read.data}
          assigning={assignTerminal.isPending}
          onAssign={(terminalId, outletId) => assignTerminal.mutate({ terminalId, outletId })}
        />
      )}
      {adding ? (
        <GolfOutletForm
          pending={addOutlet.isPending}
          error={addOutlet.error}
          onAdd={(name) => addOutlet.mutate(name, { onSuccess: () => setAdding(false) })}
          onClose={() => setAdding(false)}
        />
      ) : null}
    </>
  );
}

type SectionsProps = {
  readonly data: StoreOutlets;
  readonly assigning: boolean;
  readonly onAssign: (terminalId: string, outletId: string | null) => void;
};

type OutletRow = StoreOutlets["outlets"][number] & { readonly codes: string };

const outletColumn = dataTableColumns<OutletRow>();
const OUTLET_COLUMNS = outletColumn.columns([
  outletColumn.display({
    id: "outlet",
    header: "Outlet",
    meta: { cell: "font-medium" },
    cell: ({ row }) => row.original.name,
  }),
  outletColumn.display({ id: "terminals", header: "Terminals", cell: ({ row }) => row.original.codes || "None yet" }),
]);

type TerminalRow = StoreOutlets["terminals"][number] &
  Omit<SectionsProps, "data"> & {
    readonly outlets: StoreOutlets["outlets"];
  };

function OutletPicker({ terminal }: { readonly terminal: TerminalRow }) {
  return (
    <Select
      density="compact"
      className="w-56"
      aria-label={`Outlet of ${terminal.code}`}
      disabled={terminal.assigning}
      value={terminal.outletId ?? ""}
      onChange={(event) => terminal.onAssign(terminal.id, event.target.value === "" ? null : event.target.value)}
    >
      <option value="">No outlet</option>
      {terminal.outlets.map((outlet) => (
        <option key={outlet.id} value={outlet.id}>
          {outlet.name}
        </option>
      ))}
    </Select>
  );
}

const terminalColumn = dataTableColumns<TerminalRow>();
const TERMINAL_COLUMNS = terminalColumn.columns([
  terminalColumn.display({
    id: "terminal",
    header: "Terminal",
    meta: { cell: "font-medium" },
    cell: ({ row }) => row.original.code,
  }),
  terminalColumn.display({
    id: "outlet",
    header: "Outlet",
    cell: ({ row }) => <OutletPicker terminal={row.original} />,
  }),
]);

function Sections({ data: { outlets, terminals }, assigning, onAssign }: SectionsProps) {
  const codesOf = (outletId: string) =>
    terminals
      .filter((terminal) => terminal.outletId === outletId)
      .map((terminal) => terminal.code)
      .join(", ");
  return (
    <div className="grid items-start gap-6 lg:grid-cols-2">
      <section aria-label="Outlets of this store">
        <Card>
          <CardHeader>
            <CardTitle>Outlets</CardTitle>
          </CardHeader>
          <CardContent className="overflow-hidden p-0">
            {outlets.length === 0 ? (
              <DashboardEmpty title="No outlet yet." hint="Add one, then put terminals in it." />
            ) : (
              <DataTable
                columns={OUTLET_COLUMNS}
                data={outlets.map((outlet) => ({ ...outlet, codes: codesOf(outlet.id) }))}
                rowId={(outlet) => outlet.id}
              />
            )}
          </CardContent>
        </Card>
      </section>
      <section aria-label="Terminal assignment">
        <Card>
          <CardHeader>
            <CardTitle>Terminal / Outlet</CardTitle>
          </CardHeader>
          <CardContent className="overflow-hidden p-0">
            {terminals.length === 0 ? (
              <DashboardEmpty title="This store has no terminal yet." hint="Add one on the Terminals page." />
            ) : (
              <DataTable
                columns={TERMINAL_COLUMNS}
                data={terminals.map((terminal) => ({ ...terminal, outlets, assigning, onAssign }))}
                rowId={(terminal) => terminal.id}
              />
            )}
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
