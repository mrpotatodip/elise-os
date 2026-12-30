import { useForm } from "@tanstack/react-form";

import { useDashboardCustomerActions } from "../hooks/use-dashboard-customer-actions.ts";
import {
  DashboardCustomerAddressFormSchema,
  type DashboardCustomerAddressForm,
} from "../schemas/dashboard-customer-forms.ts";
import { DashboardStaffDialog } from "./dashboard-staff-dialog.tsx";
import { DashboardTextField } from "./dashboard-text-field.tsx";

export type DashboardCustomerAddressProps = { readonly partyId: string; readonly onClose: () => void };

const EMPTY: DashboardCustomerAddressForm = {
  line1: "",
  line2: "",
  city: "",
  province: "",
  postalCode: "",
  country: "",
};

const LABELS = {
  line1: "Street address",
  line2: "Address line 2",
  city: "City",
  province: "Province",
  postalCode: "Postal code",
  country: "Country",
} as const;

const orNull = (value: string) => value.trim() || null;

export function DashboardCustomerAddress({ partyId, onClose }: DashboardCustomerAddressProps) {
  const { addAddress } = useDashboardCustomerActions();
  const form = useForm({
    defaultValues: EMPTY,
    validators: { onSubmit: DashboardCustomerAddressFormSchema },
    onSubmit: ({ value }) => {
      const body = {
        line1: value.line1.trim(),
        line2: orNull(value.line2),
        city: orNull(value.city),
        province: orNull(value.province),
        postalCode: orNull(value.postalCode),
        country: orNull(value.country),
      };
      addAddress.mutate({ partyId, body }, { onSuccess: onClose });
    },
  });
  return (
    <DashboardStaffDialog
      title="Add address"
      description="Only the street address is needed."
      action="Add address"
      pending={addAddress.isPending}
      error={addAddress.error}
      onSubmit={() => void form.handleSubmit()}
      onClose={onClose}
    >
      {(["line1", "line2", "city", "province", "postalCode", "country"] as const).map((name) => (
        <form.Field key={name} name={name}>
          {(field) => (
            <DashboardTextField
              id={`address-${name}`}
              label={LABELS[name]}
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
