import { useState } from "react";

import { Button } from "#/components/ui/button";
import { Card } from "#/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "#/components/ui/table";

import { useDashboardModifierGroups } from "../hooks/use-dashboard-catalogue.ts";
import { useDashboardMay } from "../hooks/use-dashboard.ts";
import { useDashboardSkuNames } from "../hooks/use-dashboard-sku-names.ts";
import { modifierPicks } from "../utils/dashboard-modifier-picks.ts";
import { DashboardBreadcrumb } from "./dashboard-breadcrumb.tsx";
import { DashboardEmpty } from "./dashboard-empty.tsx";
import { DashboardLoadState } from "./dashboard-load-state.tsx";
import { DashboardModifierGroupDialog } from "./dashboard-modifier-group-dialog.tsx";
import { DashboardPageHeader } from "./dashboard-page-header.tsx";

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
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Group</TableHead>
                <TableHead>Picks</TableHead>
                <TableHead>Choices</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {groups.data.map((group) => (
                <TableRow key={group.id}>
                  <TableCell className="font-medium">{group.name}</TableCell>
                  <TableCell>{modifierPicks(group)}</TableCell>
                  <TableCell>{group.choices.map((choice) => skuName(choice.skuId)).join(", ")}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>
      {adding ? <DashboardModifierGroupDialog onClose={() => setAdding(false)} /> : null}
    </>
  );
}
