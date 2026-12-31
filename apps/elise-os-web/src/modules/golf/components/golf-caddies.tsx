import { useState } from "react";

import type { Caddie } from "@repo/contracts";

import { Alert } from "#/components/ui/alert";
import { Badge } from "#/components/ui/badge";
import { Button } from "#/components/ui/button";
import { Card } from "#/components/ui/card";
import { Menu } from "#/components/ui/menu";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "#/components/ui/table";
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
        <Alert>{dashboardProblem(changeCaddie.error)}</Alert>
      )}
      <Card>
        {caddies.data === undefined ? (
          <DashboardLoadState error={caddies.error} onRetry={() => void caddies.refetch()} />
        ) : caddies.data.length === 0 ? (
          <DashboardEmpty title="No caddies yet." hint="Add the first caddie so staff can pick one for a round." />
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
                <TableRow key={caddie.id} className="relative">
                  <TableCell className="tabular-nums">{caddie.number}</TableCell>
                  <TableCell>
                    <button
                      type="button"
                      aria-label={caddie.name}
                      className="font-medium after:absolute after:inset-0 focus-visible:outline-2 focus-visible:outline-ring"
                      onClick={() => setOpen(caddie)}
                    >
                      {caddie.name}
                    </button>
                  </TableCell>
                  <TableCell>
                    <Badge variant={caddie.status === "active" ? "success" : "neutral"}>
                      {caddie.status === "active" ? "Active" : "Ended"}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div className="relative z-10 flex justify-end">
                      <Menu
                        label={`Actions for ${caddie.name}`}
                        actions={[
                          { label: "Edit", onSelect: () => setOpen(caddie) },
                          ...(caddie.status === "active"
                            ? [{ label: "End", destructive: true, onSelect: () => setEnding(caddie) }]
                            : []),
                        ]}
                      />
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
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
