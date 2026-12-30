import { useForm } from "@tanstack/react-form";
import { useState } from "react";

import type { StaffListItem } from "@repo/contracts";

import { Field } from "#/components/ui/field";
import { Input } from "#/components/ui/input";

import { useDashboardInviteActions } from "../hooks/use-dashboard-invite-actions.ts";
import { DashboardInviteFormSchema, type DashboardInviteForm } from "../schemas/dashboard-invite-form.ts";
import { dashboardInviteLink } from "../utils/dashboard-invite-link.ts";
import { DashboardStaffDialog } from "./dashboard-staff-dialog.tsx";
import { DashboardTextField } from "./dashboard-text-field.tsx";

export type DashboardStaffInviteProps = {
  readonly staff: StaffListItem;
  readonly onClose: () => void;
};

const EMPTY: DashboardInviteForm = { to: "" };

export function DashboardStaffInvite({ staff, onClose }: DashboardStaffInviteProps) {
  const { createInvite } = useDashboardInviteActions();
  const [copied, setCopied] = useState(false);
  const form = useForm({
    defaultValues: EMPTY,
    validators: { onSubmit: DashboardInviteFormSchema },
    onSubmit: ({ value }) => {
      const to = value.to.trim();
      createInvite.mutate({ staffId: staff.id, body: to.includes("@") ? { email: to } : { phone: to } });
    },
  });
  const link =
    createInvite.data === undefined ? null : dashboardInviteLink(window.location.origin, createInvite.data.token);

  if (link !== null) {
    return (
      <DashboardStaffDialog
        title="Invite link"
        description={`Copy it and send it to ${staff.name}. It works once, for 7 days, and is not shown again.`}
        action={copied ? "Copied" : "Copy link"}
        cancel="Done"
        pending={false}
        error={null}
        onSubmit={() => void navigator.clipboard.writeText(link).then(() => setCopied(true))}
        onClose={onClose}
      >
        <Field id="invite-link" label="Link" message={undefined}>
          <Input id="invite-link" density="compact" readOnly value={link} onFocus={(event) => event.target.select()} />
        </Field>
      </DashboardStaffDialog>
    );
  }

  return (
    <DashboardStaffDialog
      title={`Invite ${staff.name}`}
      description="Gives them a login for the dashboard. A newer invite replaces the one before."
      action="Make link"
      pending={createInvite.isPending}
      error={createInvite.error}
      onSubmit={() => void form.handleSubmit()}
      onClose={onClose}
    >
      <form.Field name="to">
        {(field) => (
          <DashboardTextField
            id="invite-to"
            label="Their email or phone"
            value={field.state.value}
            onChange={field.handleChange}
            message={field.state.meta.errors[0]?.message}
          />
        )}
      </form.Field>
    </DashboardStaffDialog>
  );
}
