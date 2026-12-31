import { useState } from "react";

import type { StoreListItem, TerminalListItem } from "@repo/contracts";

import { Badge } from "#/components/ui/badge";
import { Button } from "#/components/ui/button";
import { Card } from "#/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "#/components/ui/table";

import { useDashboardStore } from "../hooks/use-dashboard-store.ts";
import { useDashboardTerminals } from "../hooks/use-dashboard-terminals.ts";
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

function StoreTerminals({ store }: { readonly store: StoreListItem }) {
  const terminals = useDashboardTerminals(store.id);
  const [adding, setAdding] = useState(false);
  const [revoking, setRevoking] = useState<TerminalListItem>();

  return (
    <>
      <DashboardPageHeader title="Terminals" description={`The tablets that sell at ${store.name}.`}>
        <Button size="compact" onClick={() => setAdding(true)}>
          Add terminal
        </Button>
      </DashboardPageHeader>
      <Card>
        {terminals.data === undefined ? (
          <DashboardLoadState error={terminals.error} onRetry={() => void terminals.refetch()} />
        ) : terminals.data.length === 0 ? (
          <p className="px-5 py-4 text-sm text-muted-foreground">This store has no terminal yet.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Code</TableHead>
                <TableHead>Status</TableHead>
                <TableHead aria-label="Actions" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {terminals.data.map((terminal) => (
                <TableRow key={terminal.id}>
                  <TableCell className="font-medium">{terminal.code}</TableCell>
                  <TableCell>
                    <Badge variant={STATUS[terminal.status].variant}>{STATUS[terminal.status].label}</Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    {terminal.status === "revoked" ? null : (
                      <Button size="compact" variant="ghost" onClick={() => setRevoking(terminal)}>
                        Revoke
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>
      {adding ? <DashboardTerminalDialog store={store} onClose={() => setAdding(false)} /> : null}
      {revoking === undefined ? null : (
        <DashboardTerminalRevokeDialog store={store} terminal={revoking} onClose={() => setRevoking(undefined)} />
      )}
    </>
  );
}
