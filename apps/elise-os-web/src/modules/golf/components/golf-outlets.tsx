import { Alert } from "#/components/ui/alert";
import { Button } from "#/components/ui/button";
import { Card } from "#/components/ui/card";
import { Select } from "#/components/ui/select";
import { DashboardPageHeader, useDashboardStore } from "#/modules/dashboard";

import { useGolfActions, useGolfOutlets } from "../hooks/use-golf-outlets.ts";
import { GolfOutletForm } from "./golf-outlet-form.tsx";

export type GolfOutletsProps = { readonly send: typeof fetch };

export function GolfOutlets({ send }: GolfOutletsProps) {
  const store = useDashboardStore();
  return (
    <>
      <DashboardPageHeader
        title="Outlets"
        description="The terminals that make up each place that sells, such as a tee house."
      />
      {store === null ? null : <GolfStoreOutlets key={store.id} send={send} storeId={store.id} />}
    </>
  );
}

function GolfStoreOutlets({ send, storeId }: GolfOutletsProps & { readonly storeId: string }) {
  const read = useGolfOutlets(send, storeId);
  const { addOutlet, assignTerminal } = useGolfActions(send, storeId);
  const failure = addOutlet.error ?? assignTerminal.error;

  if (read.data === undefined) {
    return read.error === null ? (
      <p className="text-sm text-muted-foreground">Loading…</p>
    ) : (
      <div className="grid justify-items-start gap-3">
        <Alert>{read.error.message}</Alert>
        <Button size="large" onClick={() => void read.refetch()}>
          Try again
        </Button>
      </div>
    );
  }
  const { outlets, terminals } = read.data;

  return (
    <>
      {failure === null ? null : <Alert>{failure.message}</Alert>}
      <GolfOutletForm
        pending={addOutlet.isPending}
        onAdd={async (name) => {
          await addOutlet.mutateAsync(name);
        }}
      />
      <Card>
        {terminals.length === 0 ? (
          <p className="p-4 text-sm text-muted-foreground">This store has no terminal yet.</p>
        ) : (
          <ul>
            {terminals.map((terminal) => (
              <li key={terminal.id} className="flex items-center justify-between gap-4 border-b p-4 last:border-b-0">
                <span className="text-sm font-medium">{terminal.code}</span>
                <Select
                  density="compact"
                  className="w-56"
                  aria-label={`Outlet of ${terminal.code}`}
                  disabled={assignTerminal.isPending}
                  value={terminal.outletId ?? ""}
                  onChange={(event) =>
                    assignTerminal.mutate({
                      terminalId: terminal.id,
                      outletId: event.target.value === "" ? null : event.target.value,
                    })
                  }
                >
                  <option value="">No outlet</option>
                  {outlets.map((outlet) => (
                    <option key={outlet.id} value={outlet.id}>
                      {outlet.name}
                    </option>
                  ))}
                </Select>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
