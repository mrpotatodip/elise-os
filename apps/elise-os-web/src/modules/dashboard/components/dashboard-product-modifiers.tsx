import { useState } from "react";

import { Alert } from "#/components/ui/alert";
import { Button } from "#/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "#/components/ui/card";
import { Select } from "#/components/ui/select";

import { useDashboardCatalogueActions } from "../hooks/use-dashboard-catalogue-actions.ts";
import { useDashboardModifierGroups } from "../hooks/use-dashboard-catalogue.ts";
import { useDashboardMay } from "../hooks/use-dashboard.ts";
import { modifierPicks } from "../utils/dashboard-modifier-picks.ts";
import { dashboardProblem } from "../utils/dashboard-problems.ts";
import { DashboardEmpty } from "./dashboard-empty.tsx";
import { DashboardLoadState } from "./dashboard-load-state.tsx";
import { DashboardPageLink } from "./dashboard-page-link.tsx";

export type DashboardProductModifiersProps = {
  readonly productId: string;
  readonly offeredIds: readonly string[];
};

export function DashboardProductModifiers({ productId, offeredIds }: DashboardProductModifiersProps) {
  const groups = useDashboardModifierGroups();
  const mayEdit = useDashboardMay("catalogue.manage");
  const { offerModifierGroup } = useDashboardCatalogueActions();
  const [groupId, setGroupId] = useState("");
  const offered = offeredIds.flatMap((id) => groups.data?.find((group) => group.id === id) ?? []);
  const offerable = groups.data?.filter((group) => !offeredIds.includes(group.id)) ?? [];

  return (
    <Card>
      <CardHeader className="flex-row flex-wrap items-center justify-between gap-3">
        <CardTitle>Modifiers</CardTitle>
        <DashboardPageLink to="/dashboard/catalogue/modifiers">Modifier groups</DashboardPageLink>
      </CardHeader>
      <CardContent className="overflow-hidden p-0">
        {groups.data === undefined ? (
          <DashboardLoadState error={groups.error} onRetry={() => void groups.refetch()} />
        ) : offered.length === 0 ? (
          <DashboardEmpty
            title="No modifier group is offered on this product."
            hint="Offer a group to let staff pick its options when they sell it."
          />
        ) : (
          <ul className="divide-y text-sm">
            {offered.map((group) => (
              <li key={group.id} className="flex justify-between gap-3 px-5 py-3">
                {group.name}
                <span className="text-muted-foreground">{modifierPicks(group)}</span>
              </li>
            ))}
          </ul>
        )}
        {mayEdit && offerable.length > 0 ? (
          <div className="flex flex-wrap items-center gap-3 border-t p-5">
            <Select
              density="compact"
              className="w-auto"
              aria-label="Modifier group to offer"
              value={groupId}
              onChange={(event) => setGroupId(event.target.value)}
            >
              <option value="">Pick a group</option>
              {offerable.map((group) => (
                <option key={group.id} value={group.id}>
                  {group.name}
                </option>
              ))}
            </Select>
            <Button
              disabled={groupId === "" || offerModifierGroup.isPending}
              onClick={() =>
                offerModifierGroup.mutate(
                  { productId, groupId, position: offeredIds.length + 1 },
                  { onSuccess: () => setGroupId("") },
                )
              }
            >
              Offer
            </Button>
            {offerModifierGroup.error === null ? null : <Alert>{dashboardProblem(offerModifierGroup.error)}</Alert>}
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
