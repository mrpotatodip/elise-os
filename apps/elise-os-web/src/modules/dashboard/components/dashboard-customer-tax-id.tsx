import { useForm } from "@tanstack/react-form";

import { useDashboardCustomerActions } from "../hooks/use-dashboard-customer-actions.ts";
import {
  DashboardCustomerTaxIdFormSchema,
  type DashboardCustomerTaxIdForm,
} from "../schemas/dashboard-customer-forms.ts";
import { ID_KINDS, readIdKind } from "../utils/dashboard-customer-labels.ts";
import { DashboardSelectField } from "./dashboard-select-field.tsx";
import { DashboardStaffDialog } from "./dashboard-staff-dialog.tsx";
import { DashboardTextField } from "./dashboard-text-field.tsx";

export type DashboardCustomerTaxIdProps = { readonly partyId: string; readonly onClose: () => void };

const EMPTY: DashboardCustomerTaxIdForm = { kind: "senior", number: "" };

export function DashboardCustomerTaxId({ partyId, onClose }: DashboardCustomerTaxIdProps) {
  const { addTaxId } = useDashboardCustomerActions();
  const form = useForm({
    defaultValues: EMPTY,
    validators: { onSubmit: DashboardCustomerTaxIdFormSchema },
    onSubmit: ({ value }) =>
      addTaxId.mutate({ partyId, body: { ...value, number: value.number.trim() } }, { onSuccess: onClose }),
  });
  return (
    <DashboardStaffDialog
      title="Add ID number"
      description="A senior citizen, PWD or tax ID number."
      action="Add ID number"
      pending={addTaxId.isPending}
      error={addTaxId.error}
      onSubmit={() => void form.handleSubmit()}
      onClose={onClose}
    >
      <form.Field name="kind">
        {(field) => (
          <DashboardSelectField
            id="tax-id-kind"
            label="Type"
            value={field.state.value}
            options={ID_KINDS}
            onChange={(value) => field.handleChange(readIdKind(value))}
          />
        )}
      </form.Field>
      <form.Field name="number">
        {(field) => (
          <DashboardTextField
            id="tax-id-number"
            label="Number"
            value={field.state.value}
            message={field.state.meta.errors[0]?.message}
            onChange={field.handleChange}
          />
        )}
      </form.Field>
    </DashboardStaffDialog>
  );
}
