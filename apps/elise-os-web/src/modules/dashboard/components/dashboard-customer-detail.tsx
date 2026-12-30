import { Link } from "@tanstack/react-router";
import { useState } from "react";

import { Alert } from "#/components/ui/alert";
import { Badge } from "#/components/ui/badge";
import { Button } from "#/components/ui/button";
import { Card } from "#/components/ui/card";

import { useDashboardCustomerActions } from "../hooks/use-dashboard-customer-actions.ts";
import { useDashboardCustomer } from "../hooks/use-dashboard-customers.ts";
import { idKindLabel } from "../utils/dashboard-customer-labels.ts";
import { dashboardProblem } from "../utils/dashboard-problems.ts";
import { DashboardCustomerAddress } from "./dashboard-customer-address.tsx";
import { DashboardCustomerContact } from "./dashboard-customer-contact.tsx";
import { DashboardCustomerDetails } from "./dashboard-customer-details.tsx";
import { DashboardCustomerGroup } from "./dashboard-customer-group.tsx";
import { DashboardCustomerSection } from "./dashboard-customer-section.tsx";
import { DashboardCustomerTaxId } from "./dashboard-customer-tax-id.tsx";
import { DashboardLoadState } from "./dashboard-load-state.tsx";
import { DashboardPageHeader } from "./dashboard-page-header.tsx";

export type DashboardCustomerDetailProps = { readonly partyId: string };

type Task = "details" | "contact" | "address" | "tax-id";

export function DashboardCustomerDetail({ partyId }: DashboardCustomerDetailProps) {
  const customer = useDashboardCustomer(partyId);
  const { updateCustomer } = useDashboardCustomerActions();
  const [task, setTask] = useState<Task>();
  const close = () => setTask(undefined);

  if (customer.data === undefined) {
    return <DashboardLoadState error={customer.error} onRetry={() => void customer.refetch()} />;
  }
  const party = customer.data;
  const { name, archived, person, organisation, contacts, addresses, taxIds } = party;
  const facts = person
    ? [
        ["Given name", person.givenName],
        ["Family name", person.familyName],
        ["Birth date", person.birthDate],
      ]
    : [
        ["Legal name", organisation?.legalName],
        ["Trade name", organisation?.tradeName],
      ];

  return (
    <>
      <Link to="/dashboard/customers" className="text-sm text-muted-foreground underline-offset-4 hover:underline">
        Back to customers
      </Link>
      <DashboardPageHeader title={name} description={person ? "Person" : "Organisation"}>
        {archived ? <Badge variant="warning">Archived</Badge> : null}
        <Button size="compact" variant="secondary" onClick={() => setTask("details")}>
          Edit
        </Button>
        <Button
          size="compact"
          variant="secondary"
          disabled={updateCustomer.isPending}
          onClick={() => updateCustomer.mutate({ partyId, body: { archived: !archived } })}
        >
          {archived ? "Unarchive" : "Archive"}
        </Button>
      </DashboardPageHeader>
      {updateCustomer.error === null ? null : <Alert>{dashboardProblem(updateCustomer.error)}</Alert>}
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Card>
          <h2 className="border-b px-5 py-3 text-sm font-semibold">Details</h2>
          <dl className="grid grid-cols-[8rem_1fr] gap-x-4 gap-y-2 p-5 text-sm">
            {facts.map(([label, value]) => (
              <div key={label} className="contents">
                <dt className="text-muted-foreground">{label}</dt>
                <dd>{value ?? "—"}</dd>
              </div>
            ))}
          </dl>
        </Card>
        <DashboardCustomerGroup party={party} />
        <DashboardCustomerSection
          title="Contacts"
          action="Add contact"
          onAdd={() => setTask("contact")}
          rows={contacts.map((contact) => ({
            id: contact.id,
            label: contact.kind === "phone" ? "Phone" : "Email",
            value: contact.value,
          }))}
        />
        <DashboardCustomerSection
          title="Addresses"
          action="Add address"
          onAdd={() => setTask("address")}
          rows={addresses.map(({ id, line1, line2, city, province, postalCode, country }) => ({
            id,
            label: "Address",
            value: [line1, line2, city, province, postalCode, country].filter(Boolean).join(", "),
          }))}
        />
        <DashboardCustomerSection
          title="ID numbers"
          action="Add ID number"
          onAdd={() => setTask("tax-id")}
          empty={taxIds === undefined ? "Your permission role does not show ID numbers." : "None recorded."}
          rows={(taxIds ?? []).map((taxId) => ({
            id: taxId.id,
            label: idKindLabel(taxId.kind),
            value: taxId.number,
          }))}
        />
      </div>
      {task === "details" ? <DashboardCustomerDetails party={party} onClose={close} /> : null}
      {task === "contact" ? <DashboardCustomerContact partyId={partyId} onClose={close} /> : null}
      {task === "address" ? <DashboardCustomerAddress partyId={partyId} onClose={close} /> : null}
      {task === "tax-id" ? <DashboardCustomerTaxId partyId={partyId} onClose={close} /> : null}
    </>
  );
}
