import { useState } from "react";

import type { Caddie } from "@repo/contracts";

import { Alert } from "#/components/ui/alert";
import { Badge } from "#/components/ui/badge";
import { Button } from "#/components/ui/button";
import { Card } from "#/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "#/components/ui/table";
import { DashboardLoadState, DashboardPageHeader, dashboardProblem } from "#/modules/dashboard";

import { useGolfCaddieActions, useGolfCaddies } from "../hooks/use-golf-caddies.ts";
import { GolfCaddieDialog } from "./golf-caddie-dialog.tsx";

export type GolfCaddiesProps = { readonly send: typeof fetch };

export function GolfCaddies({ send }: GolfCaddiesProps) {
  const caddies = useGolfCaddies(send);
  const { changeCaddie } = useGolfCaddieActions(send);
  const [open, setOpen] = useState<Caddie | "new">();

  return (
    <>
      <DashboardPageHeader title="Caddies" description="Staff pick a round's caddie from the active ones.">
        <Button size="compact" onClick={() => setOpen("new")}>
          Add caddie
        </Button>
      </DashboardPageHeader>
      {changeCaddie.error === null ? null : <Alert>{dashboardProblem(changeCaddie.error)}</Alert>}
      <Card>
        {caddies.data === undefined ? (
          <DashboardLoadState error={caddies.error} onRetry={() => void caddies.refetch()} />
        ) : caddies.data.length === 0 ? (
          <p className="px-5 py-4 text-sm text-muted-foreground">No caddies yet.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Number</TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Status</TableHead>
                <TableHead aria-label="Actions" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {caddies.data.map((caddie) => (
                <TableRow key={caddie.id}>
                  <TableCell className="tabular-nums">{caddie.number}</TableCell>
                  <TableCell className="font-medium">{caddie.name}</TableCell>
                  <TableCell>
                    <Badge variant={caddie.status === "active" ? "success" : "neutral"}>
                      {caddie.status === "active" ? "Active" : "Ended"}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-2">
                      <Button size="compact" variant="ghost" onClick={() => setOpen(caddie)}>
                        Edit
                      </Button>
                      {caddie.status === "active" ? (
                        <Button
                          size="compact"
                          variant="ghost"
                          disabled={changeCaddie.isPending}
                          onClick={() => changeCaddie.mutate({ caddieId: caddie.id, change: { status: "ended" } })}
                        >
                          End
                        </Button>
                      ) : null}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>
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
