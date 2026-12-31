import { useState } from "react";

import type { StoreOutlets } from "@repo/contracts";

import { Alert } from "#/components/ui/alert";
import { Button } from "#/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "#/components/ui/card";
import { Select } from "#/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "#/components/ui/table";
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
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Outlet</TableHead>
                    <TableHead>Terminals</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {outlets.map((outlet) => (
                    <TableRow key={outlet.id}>
                      <TableCell className="font-medium">{outlet.name}</TableCell>
                      <TableCell>{codesOf(outlet.id) || "None yet"}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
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
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Terminal</TableHead>
                    <TableHead>Outlet</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {terminals.map((terminal) => (
                    <TableRow key={terminal.id}>
                      <TableCell className="font-medium">{terminal.code}</TableCell>
                      <TableCell>
                        <Select
                          density="compact"
                          className="w-56"
                          aria-label={`Outlet of ${terminal.code}`}
                          disabled={assigning}
                          value={terminal.outletId ?? ""}
                          onChange={(event) =>
                            onAssign(terminal.id, event.target.value === "" ? null : event.target.value)
                          }
                        >
                          <option value="">No outlet</option>
                          {outlets.map((outlet) => (
                            <option key={outlet.id} value={outlet.id}>
                              {outlet.name}
                            </option>
                          ))}
                        </Select>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
