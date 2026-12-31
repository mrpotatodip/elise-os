import { useState } from "react";

import { Button } from "#/components/ui/button";
import { Card } from "#/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "#/components/ui/table";

import { useDashboardPriceActions } from "../hooks/use-dashboard-price-actions.ts";
import { useDashboardChannels } from "../hooks/use-dashboard-prices.ts";
import { useDashboardMay } from "../hooks/use-dashboard.ts";
import { DashboardBreadcrumb } from "./dashboard-breadcrumb.tsx";
import { DashboardEmpty } from "./dashboard-empty.tsx";
import { DashboardLoadState } from "./dashboard-load-state.tsx";
import { DashboardNameDialog } from "./dashboard-name-dialog.tsx";
import { DashboardPageHeader } from "./dashboard-page-header.tsx";

export function DashboardChannels() {
  const channels = useDashboardChannels();
  const mayEdit = useDashboardMay("price.manage");
  const { addChannel } = useDashboardPriceActions();
  const [adding, setAdding] = useState(false);

  return (
    <>
      <DashboardBreadcrumb parent="Price lists" to="/dashboard/price-lists" current="Channels" />
      <DashboardPageHeader title="Channels" description="How something is sold, which a price can depend on.">
        {mayEdit ? (
          <Button size="compact" onClick={() => setAdding(true)}>
            Add channel
          </Button>
        ) : null}
      </DashboardPageHeader>
      <Card>
        {channels.data === undefined ? (
          <DashboardLoadState error={channels.error} onRetry={() => void channels.refetch()} />
        ) : channels.data.length === 0 ? (
          <DashboardEmpty title="No channels yet." />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Channel</TableHead>
                <TableHead>Key</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {channels.data.map((channel) => (
                <TableRow key={channel.id}>
                  <TableCell className="font-medium">{channel.name}</TableCell>
                  <TableCell className="text-muted-foreground">{channel.key}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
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
