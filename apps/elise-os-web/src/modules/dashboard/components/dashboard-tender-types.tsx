import { useState } from "react";

import type { TenderType } from "@repo/contracts";

import { Button } from "#/components/ui/button";
import { Card } from "#/components/ui/card";
import { DataTable } from "#/components/ui/data-table";
import { dataTableColumns } from "#/lib/data-table";

import { useDashboardTenderTypes } from "../hooks/use-dashboard-store-settings.ts";
import { useDashboardMay } from "../hooks/use-dashboard.ts";
import { tenderKindLabel, tenderTraits } from "../utils/dashboard-tender-labels.ts";
import { DashboardEmpty } from "./dashboard-empty.tsx";
import { DashboardLoadState } from "./dashboard-load-state.tsx";
import { DashboardPageHeader } from "./dashboard-page-header.tsx";
import { DashboardTenderTypeDialog } from "./dashboard-tender-type-dialog.tsx";

const traitsOf = (tender: TenderType) => tenderTraits(tender).join(", ") || "—";

const column = dataTableColumns<TenderType>();
const COLUMNS = column.columns([
  column.display({ id: "name", header: "Name", meta: { cell: "font-medium" }, cell: ({ row }) => row.original.name }),
  column.display({
    id: "key",
    header: "Key",
    meta: { cell: "text-muted-foreground" },
    cell: ({ row }) => row.original.key,
  }),
  column.display({ id: "kind", header: "Kind", cell: ({ row }) => tenderKindLabel(row.original.kind) }),
  column.display({ id: "traits", header: "At the till", cell: ({ row }) => traitsOf(row.original) }),
]);

export function DashboardTenderTypes() {
  const tenders = useDashboardTenderTypes();
  const mayEdit = useDashboardMay("tender.manage");
  const [adding, setAdding] = useState(false);

  return (
    <>
      <DashboardPageHeader title="Tender types" description="The ways the till takes payment.">
        {mayEdit ? <Button onClick={() => setAdding(true)}>Add tender type</Button> : null}
      </DashboardPageHeader>
      <Card>
        {tenders.data === undefined ? (
          <DashboardLoadState error={tenders.error} onRetry={() => void tenders.refetch()} />
        ) : tenders.data.length === 0 ? (
          <DashboardEmpty title="No tender types yet." hint="Add the ways the till takes payment." />
        ) : (
          <DataTable columns={COLUMNS} data={tenders.data} rowId={(tender) => tender.id} />
        )}
      </Card>
      {adding ? <DashboardTenderTypeDialog onClose={() => setAdding(false)} /> : null}
    </>
  );
}
