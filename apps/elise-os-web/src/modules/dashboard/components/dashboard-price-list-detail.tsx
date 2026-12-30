import { Link } from "@tanstack/react-router";
import { useState } from "react";

import type { PriceRowListItem } from "@repo/contracts";

import { Badge } from "#/components/ui/badge";
import { Button } from "#/components/ui/button";
import { Card } from "#/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "#/components/ui/table";

import { useDashboardMoney } from "../hooks/use-dashboard-money.ts";
import { useDashboardChannels, useDashboardPriceLists, useDashboardPriceRows } from "../hooks/use-dashboard-prices.ts";
import { useDashboardCustomerGroups } from "../hooks/use-dashboard-customers.ts";
import { useDashboardMay } from "../hooks/use-dashboard.ts";
import { DashboardLoadState } from "./dashboard-load-state.tsx";
import { DashboardPageHeader } from "./dashboard-page-header.tsx";
import { DashboardPriceRowDialog } from "./dashboard-price-row-dialog.tsx";

export type DashboardPriceListDetailProps = { readonly priceListId: string };

const STATUSES = {
  current: { label: "Current", variant: "success" },
  scheduled: { label: "Scheduled", variant: "warning" },
  past: { label: "Past", variant: "outline" },
} as const;

export function DashboardPriceListDetail({ priceListId }: DashboardPriceListDetailProps) {
  const lists = useDashboardPriceLists();
  const rows = useDashboardPriceRows(priceListId);
  const groups = useDashboardCustomerGroups();
  const channels = useDashboardChannels();
  const mayEdit = useDashboardMay("price.manage");
  const money = useDashboardMoney();
  const [adding, setAdding] = useState(false);
  const list = lists.data?.find((each) => each.id === priceListId);
  const groupName = (row: PriceRowListItem) => groups.data?.find((each) => each.id === row.customerGroupId)?.name;
  const channelName = (row: PriceRowListItem) => channels.data?.find((each) => each.id === row.channelId)?.name;

  return (
    <>
      <Link to="/dashboard/price-lists" className="text-sm text-muted-foreground underline-offset-4 hover:underline">
        Back to price lists
      </Link>
      <DashboardPageHeader
        title={list?.name ?? "Price list"}
        description="A price is never edited. Add a new price from a date."
      >
        {mayEdit ? (
          <Button size="compact" onClick={() => setAdding(true)}>
            Add price
          </Button>
        ) : null}
      </DashboardPageHeader>
      <Card>
        {rows.data === undefined ? (
          <DashboardLoadState error={rows.error} onRetry={() => void rows.refetch()} />
        ) : rows.data.length === 0 ? (
          <p className="px-5 py-4 text-sm text-muted-foreground">No prices in this list yet.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>SKU</TableHead>
                <TableHead>Product</TableHead>
                <TableHead>Price</TableHead>
                <TableHead>From</TableHead>
                <TableHead>Group</TableHead>
                <TableHead>Channel</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.data.map((row) => (
                <TableRow key={row.id}>
                  <TableCell className="font-medium">{row.skuCode}</TableCell>
                  <TableCell>{`${row.productName} ${row.variant}`}</TableCell>
                  <TableCell className="tabular-nums">{money(row.price)}</TableCell>
                  <TableCell className="tabular-nums">{row.effectiveFrom}</TableCell>
                  <TableCell>{groupName(row) ?? "Any"}</TableCell>
                  <TableCell>{channelName(row) ?? "Any"}</TableCell>
                  <TableCell>
                    <Badge variant={STATUSES[row.status].variant}>{STATUSES[row.status].label}</Badge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>
      {adding ? (
        <DashboardPriceRowDialog
          priceListId={priceListId}
          groups={groups.data ?? []}
          channels={channels.data ?? []}
          onClose={() => setAdding(false)}
        />
      ) : null}
    </>
  );
}
