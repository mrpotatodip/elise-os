import { useState } from "react";

import type { TenderType } from "@repo/contracts";

import { Button } from "#/components/ui/button";
import { Card } from "#/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "#/components/ui/table";

import { useDashboardTenderTypes } from "../hooks/use-dashboard-store-settings.ts";
import { useDashboardMe } from "../hooks/use-dashboard.ts";
import { tenderKindLabel, tenderTraits } from "../utils/dashboard-tender-labels.ts";
import { DashboardLoadState } from "./dashboard-load-state.tsx";
import { DashboardPageHeader } from "./dashboard-page-header.tsx";
import { DashboardTenderTypeDialog } from "./dashboard-tender-type-dialog.tsx";

const traitsOf = (tender: TenderType) => tenderTraits(tender).join(", ") || "—";

export function DashboardTenderTypes() {
  const tenders = useDashboardTenderTypes();
  const mayEdit = useDashboardMe().data?.permissions?.includes("tender.manage") === true;
  const [adding, setAdding] = useState(false);

  return (
    <>
      <DashboardPageHeader title="Tender types" description="The ways the till takes payment.">
        {mayEdit ? (
          <Button size="compact" onClick={() => setAdding(true)}>
            Add tender type
          </Button>
        ) : null}
      </DashboardPageHeader>
      <Card>
        {tenders.data === undefined ? (
          <DashboardLoadState error={tenders.error} onRetry={() => void tenders.refetch()} />
        ) : tenders.data.length === 0 ? (
          <p className="px-5 py-4 text-sm text-muted-foreground">No tender types yet.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Key</TableHead>
                <TableHead>Kind</TableHead>
                <TableHead>At the till</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {tenders.data.map((tender) => (
                <TableRow key={tender.id}>
                  <TableCell className="font-medium">{tender.name}</TableCell>
                  <TableCell className="text-muted-foreground">{tender.key}</TableCell>
                  <TableCell>{tenderKindLabel(tender.kind)}</TableCell>
                  <TableCell>{traitsOf(tender)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>
      {adding ? <DashboardTenderTypeDialog onClose={() => setAdding(false)} /> : null}
    </>
  );
}
