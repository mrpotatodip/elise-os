import { useForm } from "@tanstack/react-form";
import { Link } from "@tanstack/react-router";

import type { CreatedParty, CreatePartyBody } from "@repo/contracts";

import { Button } from "#/components/ui/button";
import { Dialog, DialogBody, DialogContent, DialogHeader, DialogTitle } from "#/components/ui/dialog";

import { useDashboardCustomerActions } from "../hooks/use-dashboard-customer-actions.ts";
import { DashboardCustomerAddFormSchema, type DashboardCustomerAddForm } from "../schemas/dashboard-customer-forms.ts";
import { ID_KINDS, readIdKind } from "../utils/dashboard-customer-labels.ts";
import { DashboardSelectField } from "./dashboard-select-field.tsx";
import { DashboardStaffDialog } from "./dashboard-staff-dialog.tsx";
import { DashboardTextField } from "./dashboard-text-field.tsx";

export type DashboardCustomerAddProps = {
  readonly onClose: () => void;
  readonly onOpen: (partyId: string) => void;
};

const EMPTY: DashboardCustomerAddForm = {
  kind: "person",
  name: "",
  phone: "",
  email: "",
  idKind: "senior",
  idNumber: "",
};

const MATCHED = { phone: "phone number", email: "email", taxId: "ID number" } as const;

const toBody = ({ kind, name, phone, email, idKind, idNumber }: DashboardCustomerAddForm) => {
  const contacts: CreatePartyBody["contacts"] = [];
  if (phone !== "") contacts.push({ kind: "phone", value: phone.trim() });
  if (email !== "") contacts.push({ kind: "email", value: email });
  const taxIds = idNumber === "" ? [] : [{ kind: idKind, number: idNumber.trim() }];
  const shared = { name: name.trim(), contacts, addresses: [], taxIds, customer: true };
  return kind === "person"
    ? { kind, ...shared, givenName: null, familyName: null, birthDate: null }
    : { kind, ...shared, legalName: null, tradeName: null };
};

export function DashboardCustomerAdd({ onClose, onOpen }: DashboardCustomerAddProps) {
  const { addCustomer } = useDashboardCustomerActions();
  const form = useForm({
    defaultValues: EMPTY,
    validators: { onSubmit: DashboardCustomerAddFormSchema },
    onSubmit: ({ value }) =>
      addCustomer.mutate(toBody(value), {
        onSuccess: (made) => (made.duplicates.length === 0 ? onOpen(made.id) : undefined),
      }),
  });
  if (addCustomer.data !== undefined && addCustomer.data.duplicates.length > 0) {
    return <Duplicates made={addCustomer.data} onClose={onClose} onOpen={onOpen} />;
  }
  return (
    <DashboardStaffDialog
      title="Add customer"
      description="You are warned if the phone, email or ID number is already on record."
      action="Add customer"
      pending={addCustomer.isPending}
      error={addCustomer.error}
      onSubmit={() => void form.handleSubmit()}
      onClose={onClose}
    >
      <form.Field name="kind">
        {(field) => (
          <DashboardSelectField
            id="customer-kind"
            label="Kind"
            value={field.state.value}
            options={[
              { value: "person", label: "Person" },
              { value: "organisation", label: "Organisation" },
            ]}
            onChange={(value) => field.handleChange(value === "organisation" ? value : "person")}
          />
        )}
      </form.Field>
      {(["name", "phone", "email"] as const).map((name) => (
        <form.Field key={name} name={name}>
          {(field) => (
            <DashboardTextField
              id={`customer-${name}`}
              label={{ name: "Name", phone: "Phone (optional)", email: "Email (optional)" }[name]}
              value={field.state.value}
              message={field.state.meta.errors[0]?.message}
              onChange={field.handleChange}
            />
          )}
        </form.Field>
      ))}
      <form.Field name="idKind">
        {(field) => (
          <DashboardSelectField
            id="customer-id-kind"
            label="ID type"
            value={field.state.value}
            options={ID_KINDS}
            onChange={(value) => field.handleChange(readIdKind(value))}
          />
        )}
      </form.Field>
      <form.Field name="idNumber">
        {(field) => (
          <DashboardTextField
            id="customer-id-number"
            label="ID number (optional)"
            value={field.state.value}
            message={field.state.meta.errors[0]?.message}
            onChange={field.handleChange}
          />
        )}
      </form.Field>
    </DashboardStaffDialog>
  );
}

type DuplicatesProps = DashboardCustomerAddProps & { readonly made: CreatedParty };

function Duplicates({ made, onClose, onOpen }: DuplicatesProps) {
  return (
    <Dialog open onOpenChange={(open) => (open ? undefined : onClose())}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Possible duplicate</DialogTitle>
        </DialogHeader>
        <DialogBody className="grid gap-4 text-sm">
          <p>
            {made.name} was added, but these records share details with it. If it is the same one, archive the new
            record.
          </p>
          <ul className="grid gap-2">
            {made.duplicates.map((duplicate) => (
              <li key={duplicate.partyId}>
                <Link
                  to="/dashboard/customers/$partyId"
                  params={{ partyId: duplicate.partyId }}
                  className="font-medium underline underline-offset-4"
                >
                  {duplicate.name}
                </Link>
                : same {duplicate.matched.map((match) => MATCHED[match]).join(", ")}
              </li>
            ))}
          </ul>
          <Button size="large" onClick={() => onOpen(made.id)}>
            Open the new customer
          </Button>
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}
