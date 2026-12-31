import { Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";

import { PARTY_PAGE_SIZE, type PartyListItem } from "@repo/contracts";

import { Button } from "#/components/ui/button";
import { Card } from "#/components/ui/card";
import { DataTable } from "#/components/ui/data-table";
import { Input } from "#/components/ui/input";
import { dataTableColumns } from "#/lib/data-table";

import { useDashboardCustomers } from "../hooks/use-dashboard-customers.ts";
import { DashboardCustomerAdd } from "./dashboard-customer-add.tsx";
import { DashboardEmpty } from "./dashboard-empty.tsx";
import { DashboardLoadState } from "./dashboard-load-state.tsx";
import { DashboardPageHeader } from "./dashboard-page-header.tsx";
import { DashboardPageLink } from "./dashboard-page-link.tsx";

const column = dataTableColumns<PartyListItem>();
const COLUMNS = column.columns([
  column.display({
    id: "name",
    header: "Name",
    cell: ({ row }) => (
      <Link
        to="/dashboard/customers/$partyId"
        params={{ partyId: row.original.id }}
        className="font-medium underline-offset-4 after:absolute after:inset-0 hover:underline"
      >
        {row.original.name}
      </Link>
    ),
  }),
  column.display({
    id: "kind",
    header: "Kind",
    cell: ({ row }) => (row.original.kind === "person" ? "Person" : "Organisation"),
  }),
]);

export function DashboardCustomers() {
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [adding, setAdding] = useState(false);
  const customers = useDashboardCustomers(q.trim(), page);
  const navigate = useNavigate();
  const open = (partyId: string) => void navigate({ to: "/dashboard/customers/$partyId", params: { partyId } });
  const shown = customers.data?.items.length ?? 0;
  const before = (page - 1) * PARTY_PAGE_SIZE;

  return (
    <>
      <DashboardPageHeader title="Customers" description="People and organisations that buy from you.">
        <DashboardPageLink to="/dashboard/customers/groups">Customer groups</DashboardPageLink>
        <Button onClick={() => setAdding(true)}>Add customer</Button>
      </DashboardPageHeader>
      <Card>
        <div className="flex justify-end border-b px-5 py-3">
          <Input
            type="search"
            density="compact"
            className="w-full sm:w-80"
            aria-label="Search customers"
            placeholder="Name"
            value={q}
            onChange={(event) => {
              setQ(event.target.value);
              setPage(1);
            }}
          />
        </div>
        {customers.data !== undefined && customers.error !== null ? (
          <DashboardLoadState error={customers.error} onRetry={() => void customers.refetch()} />
        ) : null}
        {customers.data === undefined ? (
          <DashboardLoadState error={customers.error} onRetry={() => void customers.refetch()} />
        ) : customers.data.total === 0 ? (
          <DashboardEmpty title="No customers found." hint="Try another name, or add a customer." />
        ) : (
          <>
            <DataTable
              columns={COLUMNS}
              data={customers.data.items}
              rowId={(customer) => customer.id}
              rowClassName={() => "relative"}
            />
            <div className="flex items-center justify-between gap-3 border-t px-5 py-3 text-sm text-muted-foreground">
              <span>
                {shown === 0 ? "0" : `${before + 1}–${before + shown}`} of {customers.data.total}
              </span>
              <div className="flex gap-2">
                <Button variant="outline" disabled={page === 1} onClick={() => setPage(page - 1)}>
                  Previous
                </Button>
                <Button
                  variant="outline"
                  disabled={before + shown >= customers.data.total}
                  onClick={() => setPage(page + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          </>
        )}
      </Card>
      {adding ? <DashboardCustomerAdd onClose={() => setAdding(false)} onOpen={open} /> : null}
    </>
  );
}
