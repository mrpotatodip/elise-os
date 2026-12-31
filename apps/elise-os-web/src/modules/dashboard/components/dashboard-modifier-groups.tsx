import { useState } from "react";

import type { ModifierGroup } from "@repo/contracts";

import { Button } from "#/components/ui/button";
import { Card } from "#/components/ui/card";
import { DataTable } from "#/components/ui/data-table";
import { dataTableColumns } from "#/lib/data-table";

import { useDashboardModifierGroups } from "../hooks/use-dashboard-catalogue.ts";
import { useDashboardMay } from "../hooks/use-dashboard.ts";
import { useDashboardSkuNames } from "../hooks/use-dashboard-sku-names.ts";
import { modifierPicks } from "../utils/dashboard-modifier-picks.ts";
import { DashboardBreadcrumb } from "./dashboard-breadcrumb.tsx";
import { DashboardEmpty } from "./dashboard-empty.tsx";
import { DashboardLoadState } from "./dashboard-load-state.tsx";
import { DashboardModifierGroupDialog } from "./dashboard-modifier-group-dialog.tsx";
import { DashboardPageHeader } from "./dashboard-page-header.tsx";

type GroupRow = { readonly group: ModifierGroup; readonly choices: string };

const column = dataTableColumns<GroupRow>();
const COLUMNS = column.columns([
  column.display({
    id: "name",
    header: "Group",
    meta: { cell: "font-medium" },
    cell: ({ row }) => row.original.group.name,
  }),
  column.display({ id: "picks", header: "Picks", cell: ({ row }) => modifierPicks(row.original.group) }),
  column.display({ id: "choices", header: "Choices", cell: ({ row }) => row.original.choices }),
]);

export function DashboardModifierGroups() {
  const groups = useDashboardModifierGroups();
  const skuName = useDashboardSkuNames();
  const mayEdit = useDashboardMay("catalogue.manage");
  const [adding, setAdding] = useState(false);

  return (
    <>
      <DashboardBreadcrumb parent="Catalogue" to="/dashboard/catalogue" current="Modifiers" />
      <DashboardPageHeader title="Modifiers" description="Options staff pick when they sell a product.">
        {mayEdit ? <Button onClick={() => setAdding(true)}>Add group</Button> : null}
      </DashboardPageHeader>
      <Card>
        {groups.data === undefined ? (
          <DashboardLoadState error={groups.error} onRetry={() => void groups.refetch()} />
        ) : groups.data.length === 0 ? (
          <DashboardEmpty title="No modifier groups yet." hint="Add a group of options, then offer it on a product." />
        ) : (
          <DataTable
            columns={COLUMNS}
            data={groups.data.map((group) => ({
              group,
              choices: group.choices.map((choice) => skuName(choice.skuId)).join(", "),
            }))}
            rowId={(row) => row.group.id}
          />
        )}
      </Card>
      {adding ? <DashboardModifierGroupDialog onClose={() => setAdding(false)} /> : null}
    </>
  );
}
