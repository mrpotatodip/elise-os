import { useState } from "react";

import { Alert } from "#/components/ui/alert";
import { Badge } from "#/components/ui/badge";
import { Button } from "#/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "#/components/ui/card";

import { useDashboardCustomerActions } from "../hooks/use-dashboard-customer-actions.ts";
import { useDashboardCustomer } from "../hooks/use-dashboard-customers.ts";
import { useDashboardToast } from "../hooks/use-dashboard-toast.ts";
import { idKindLabel } from "../utils/dashboard-customer-labels.ts";
import { formatDate } from "../utils/dashboard-moments.ts";
import { dashboardProblem } from "../utils/dashboard-problems.ts";
import { DashboardBreadcrumb } from "./dashboard-breadcrumb.tsx";
import { DashboardConfirmDialog } from "./dashboard-confirm-dialog.tsx";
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
  const toast = useDashboardToast();
  const [task, setTask] = useState<Task>();
  const [archiving, setArchiving] = useState(false);
  const close = () => setTask(undefined);

  if (customer.data === undefined) {
    return <DashboardLoadState error={customer.error} onRetry={() => void customer.refetch()} />;
  }
  const party = customer.data;
  const { name, archived, person, organisation, contacts, addresses, taxIds } = party;
  const facts = (
    person
      ? [
          ["Given name", person.givenName],
          ["Family name", person.familyName],
          ["Birth date", person.birthDate ? formatDate(person.birthDate) : person.birthDate],
        ]
      : [
          ["Legal name", organisation?.legalName],
          ["Trade name", organisation?.tradeName],
        ]
  ).filter(([, value]) => Boolean(value));
  const setArchived = (next: boolean, undoable: boolean) =>
    updateCustomer.mutate(
      { partyId, body: { archived: next } },
      {
        onSuccess: () => {
          setArchiving(false);
          toast(next ? `${name} archived` : `${name} restored`, undoable ? () => setArchived(!next, false) : undefined);
        },
      },
    );
  const sections = [
    {
      title: "Contacts",
      action: "Add contact",
      task: "contact" as const,
      rows: contacts.map((contact) => ({
        id: contact.id,
        label: contact.kind === "phone" ? "Phone" : "Email",
        value: contact.value,
      })),
    },
    {
      title: "Addresses",
      action: "Add address",
      task: "address" as const,
      rows: addresses.map(({ id, line1, line2, city, province, postalCode, country }) => ({
        id,
        label: "Address",
        value: [line1, line2, city, province, postalCode, country].filter(Boolean).join(", "),
      })),
    },
    {
      title: "ID numbers",
      action: "Add ID number",
      task: "tax-id" as const,
      rows: (taxIds ?? []).map((taxId) => ({ id: taxId.id, label: idKindLabel(taxId.kind), value: taxId.number })),
    },
  ];
  const empty = sections.filter((section) => section.rows.length === 0);

  return (
    <>
      <DashboardBreadcrumb parent="Customers" to="/dashboard/customers" current={name} />
      <DashboardPageHeader title={name} description={person ? "Person" : "Organisation"}>
        {archived ? (
          <Badge status variant="warning">
            Archived
          </Badge>
        ) : null}
        <Button variant="outline" onClick={() => setTask("details")}>
          Edit
        </Button>
        <Button
          variant="outline"
          disabled={updateCustomer.isPending}
          onClick={() => (archived ? setArchived(false, false) : setArchiving(true))}
        >
          {archived ? "Unarchive" : "Archive"}
        </Button>
      </DashboardPageHeader>
      {updateCustomer.error === null || archiving ? null : (
        <Alert variant="destructive">{dashboardProblem(updateCustomer.error)}</Alert>
      )}
      <div className="grid items-start gap-6 lg:grid-cols-2">
        {facts.length === 0 ? null : (
          <Card>
            <CardHeader>
              <CardTitle>Details</CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="grid grid-cols-[8rem_1fr] gap-x-4 gap-y-2 text-sm">
                {facts.map(([label, value]) => (
                  <div key={label} className="contents">
                    <dt className="text-muted-foreground">{label}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
            </CardContent>
          </Card>
        )}
        <DashboardCustomerGroup party={party} />
        {sections
          .filter((section) => section.rows.length > 0)
          .map((section) => (
            <DashboardCustomerSection
              key={section.title}
              title={section.title}
              action={section.action}
              rows={section.rows}
              onAdd={() => setTask(section.task)}
            />
          ))}
      </div>
      {empty.length === 0 ? null : (
        <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
          <span>Not recorded yet:</span>
          {empty.map((section) => (
            <Button key={section.title} variant="outline" onClick={() => setTask(section.task)}>
              {section.action}
            </Button>
          ))}
          {taxIds === undefined ? <span>Your permission role does not show ID numbers.</span> : null}
        </div>
      )}
      {archiving ? (
        <DashboardConfirmDialog
          title={`Archive ${name}?`}
          description="They leave the customer lists and the till. Past sales keep them, and you can unarchive them."
          action="Archive customer"
          pending={updateCustomer.isPending}
          error={updateCustomer.error}
          onConfirm={() => setArchived(true, true)}
          onClose={() => setArchiving(false)}
        />
      ) : null}
      {task === "details" ? <DashboardCustomerDetails party={party} onClose={close} /> : null}
      {task === "contact" ? <DashboardCustomerContact partyId={partyId} onClose={close} /> : null}
      {task === "address" ? <DashboardCustomerAddress partyId={partyId} onClose={close} /> : null}
      {task === "tax-id" ? <DashboardCustomerTaxId partyId={partyId} onClose={close} /> : null}
    </>
  );
}
