import { useState } from "react";

import type { Channel } from "@repo/contracts";

import { Button } from "#/components/ui/button";
import { Card } from "#/components/ui/card";
import { DataTable } from "#/components/ui/data-table";
import { dataTableColumns } from "#/lib/data-table";

import { useDashboardPriceActions } from "../hooks/use-dashboard-price-actions.ts";
import { useDashboardChannels } from "../hooks/use-dashboard-prices.ts";
import { useDashboardMay } from "../hooks/use-dashboard.ts";
import { DashboardBreadcrumb } from "./dashboard-breadcrumb.tsx";
import { DashboardEmpty } from "./dashboard-empty.tsx";
import { DashboardLoadState } from "./dashboard-load-state.tsx";
import { DashboardNameDialog } from "./dashboard-name-dialog.tsx";
import { DashboardPageHeader } from "./dashboard-page-header.tsx";

const column = dataTableColumns<Channel>();
const COLUMNS = column.columns([
  column.display({
    id: "name",
    header: "Channel",
    meta: { cell: "font-medium" },
    cell: ({ row }) => row.original.name,
  }),
  column.display({
    id: "key",
    header: "Key",
    meta: { cell: "text-muted-foreground" },
    cell: ({ row }) => row.original.key,
  }),
]);

export function DashboardChannels() {
  const channels = useDashboardChannels();
  const mayEdit = useDashboardMay("price.manage");
  const { addChannel } = useDashboardPriceActions();
  const [adding, setAdding] = useState(false);

  return (
    <>
      <DashboardBreadcrumb parent="Price lists" to="/dashboard/price-lists" current="Channels" />
      <DashboardPageHeader title="Channels" description="How something is sold, which a price can depend on.">
        {mayEdit ? <Button onClick={() => setAdding(true)}>Add channel</Button> : null}
      </DashboardPageHeader>
      <Card>
        {channels.data === undefined ? (
          <DashboardLoadState error={channels.error} onRetry={() => void channels.refetch()} />
        ) : channels.data.length === 0 ? (
          <DashboardEmpty title="No channels yet." hint="Add one if a price depends on how something is sold." />
        ) : (
          <DataTable columns={COLUMNS} data={channels.data} rowId={(channel) => channel.id} />
        )}
      </Card>
      {adding ? (
        <DashboardNameDialog
          title="Add channel"
          action="Add channel"
          id="channel"
          label="Channel name"
          keyed
          pending={addChannel.isPending}
          error={addChannel.error}
          onSave={(saved) => addChannel.mutate(saved, { onSuccess: () => setAdding(false) })}
          onClose={() => setAdding(false)}
        />
      ) : null}
    </>
  );
}
