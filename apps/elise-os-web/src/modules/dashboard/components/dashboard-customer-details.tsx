import { useForm } from "@tanstack/react-form";

import type { Party } from "@repo/contracts";

import { useDashboardCustomerActions } from "../hooks/use-dashboard-customer-actions.ts";
import {
  DashboardCustomerDetailsFormSchema,
  type DashboardCustomerDetailsForm,
} from "../schemas/dashboard-customer-forms.ts";
import { DashboardStaffDialog } from "./dashboard-staff-dialog.tsx";
import { DashboardTextField } from "./dashboard-text-field.tsx";

export type DashboardCustomerDetailsProps = { readonly party: Party; readonly onClose: () => void };

const orNull = (value: string) => value.trim() || null;

const LABELS = {
  name: "Name",
  givenName: "Given name",
  familyName: "Family name",
  birthDate: "Birth date",
  legalName: "Legal name",
  tradeName: "Trade name",
} as const;

export function DashboardCustomerDetails({ party, onClose }: DashboardCustomerDetailsProps) {
  const { updateCustomer } = useDashboardCustomerActions();
  const defaults: DashboardCustomerDetailsForm = {
    name: party.name,
    givenName: party.person?.givenName ?? "",
    familyName: party.person?.familyName ?? "",
    birthDate: party.person?.birthDate ?? "",
    legalName: party.organisation?.legalName ?? "",
    tradeName: party.organisation?.tradeName ?? "",
  };
  const fields =
    party.kind === "person"
      ? (["name", "givenName", "familyName", "birthDate"] as const)
      : (["name", "legalName", "tradeName"] as const);
  const form = useForm({
    defaultValues: defaults,
    validators: { onSubmit: DashboardCustomerDetailsFormSchema },
    onSubmit: ({ value }) => {
      const names =
        party.kind === "person"
          ? {
              givenName: orNull(value.givenName),
              familyName: orNull(value.familyName),
              birthDate: orNull(value.birthDate),
            }
          : { legalName: orNull(value.legalName), tradeName: orNull(value.tradeName) };
      const body = { name: value.name.trim(), ...names };
      updateCustomer.mutate({ partyId: party.id, body }, { onSuccess: onClose });
    },
  });
  return (
    <DashboardStaffDialog
      title="Edit details"
      description="The name shown in searches, and the names on record."
      action="Save"
      pending={updateCustomer.isPending}
      error={updateCustomer.error}
      onSubmit={() => void form.handleSubmit()}
      onClose={onClose}
    >
      {fields.map((name) => (
        <form.Field key={name} name={name}>
          {(field) => (
            <DashboardTextField
              id={`customer-${name}`}
              label={LABELS[name]}
              type={name === "birthDate" ? "date" : "text"}
              value={field.state.value}
              message={field.state.meta.errors[0]?.message}
              onChange={field.handleChange}
            />
          )}
        </form.Field>
      ))}
    </DashboardStaffDialog>
  );
}
