import { Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";

import { PARTY_PAGE_SIZE } from "@repo/contracts";

import { Button } from "#/components/ui/button";
import { Card } from "#/components/ui/card";
import { Input } from "#/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "#/components/ui/table";

import { useDashboardCustomers } from "../hooks/use-dashboard-customers.ts";
import { DashboardCustomerAdd } from "./dashboard-customer-add.tsx";
import { DashboardLoadState } from "./dashboard-load-state.tsx";
import { DashboardPageHeader } from "./dashboard-page-header.tsx";
import { DashboardPageLink } from "./dashboard-page-link.tsx";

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
        <Button size="compact" onClick={() => setAdding(true)}>
          Add customer
        </Button>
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
          <p className="px-5 py-4 text-sm text-muted-foreground">No customers found.</p>
        ) : (
          <>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Kind</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {customers.data.items.map((customer) => (
                  <TableRow key={customer.id} className="relative">
                    <TableCell>
                      <Link
                        to="/dashboard/customers/$partyId"
                        params={{ partyId: customer.id }}
                        className="font-medium underline-offset-4 after:absolute after:inset-0 hover:underline"
                      >
                        {customer.name}
                      </Link>
                    </TableCell>
                    <TableCell>{customer.kind === "person" ? "Person" : "Organisation"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <div className="flex items-center justify-between gap-3 border-t px-5 py-3 text-sm text-muted-foreground">
              <span>
                {shown === 0 ? "0" : `${before + 1}–${before + shown}`} of {customers.data.total}
              </span>
              <div className="flex gap-2">
                <Button size="compact" variant="secondary" disabled={page === 1} onClick={() => setPage(page - 1)}>
                  Previous
                </Button>
                <Button
                  size="compact"
                  variant="secondary"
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
