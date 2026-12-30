import { useForm } from "@tanstack/react-form";

import { useDashboardCustomerActions } from "../hooks/use-dashboard-customer-actions.ts";
import {
  DashboardCustomerContactFormSchema,
  type DashboardCustomerContactForm,
} from "../schemas/dashboard-customer-forms.ts";
import { DashboardSelectField } from "./dashboard-select-field.tsx";
import { DashboardStaffDialog } from "./dashboard-staff-dialog.tsx";
import { DashboardTextField } from "./dashboard-text-field.tsx";

export type DashboardCustomerContactProps = { readonly partyId: string; readonly onClose: () => void };

const EMPTY: DashboardCustomerContactForm = { kind: "phone", value: "" };

export function DashboardCustomerContact({ partyId, onClose }: DashboardCustomerContactProps) {
  const { addContact } = useDashboardCustomerActions();
  const form = useForm({
    defaultValues: EMPTY,
    validators: { onSubmit: DashboardCustomerContactFormSchema },
    onSubmit: ({ value }) => addContact.mutate({ partyId, body: value }, { onSuccess: onClose }),
  });
  return (
    <DashboardStaffDialog
      title="Add contact"
      description="A phone number or an email address."
      action="Add contact"
      pending={addContact.isPending}
      error={addContact.error}
      onSubmit={() => void form.handleSubmit()}
      onClose={onClose}
    >
      <form.Field name="kind">
        {(field) => (
          <DashboardSelectField
            id="contact-kind"
            label="Type"
            value={field.state.value}
            options={[
              { value: "phone", label: "Phone" },
              { value: "email", label: "Email" },
            ]}
            onChange={(value) => field.handleChange(value === "email" ? value : "phone")}
          />
        )}
      </form.Field>
      <form.Field name="value">
        {(field) => (
          <DashboardTextField
            id="contact-value"
            label="Phone or email"
            value={field.state.value}
            message={field.state.meta.errors[0]?.message}
            onChange={field.handleChange}
          />
        )}
      </form.Field>
    </DashboardStaffDialog>
  );
}
