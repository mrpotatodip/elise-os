import { useForm } from "@tanstack/react-form";

import type { SyncAction } from "@repo/contracts";

import { useDashboardResolveSyncAction } from "../hooks/use-dashboard-sync-actions.ts";
import { useDashboardToast } from "../hooks/use-dashboard-toast.ts";
import { DashboardResolveFormSchema } from "../schemas/dashboard-resolve-form.ts";
import { formatMoment } from "../utils/dashboard-moments.ts";
import { actionName, refusalText } from "../utils/dashboard-refusals.ts";
import { DashboardFormDialog } from "./dashboard-form-dialog.tsx";
import { DashboardTextField } from "./dashboard-text-field.tsx";

export type DashboardResolveDialogProps = {
  readonly storeId: string;
  readonly action: SyncAction;
  readonly timeZone: string;
  readonly onClose: () => void;
};

export function DashboardResolveDialog({ storeId, action, timeZone, onClose }: DashboardResolveDialogProps) {
  const resolve = useDashboardResolveSyncAction(storeId);
  const toast = useDashboardToast();
  const form = useForm({
    defaultValues: { note: "" },
    validators: { onSubmit: DashboardResolveFormSchema },
    onSubmit: ({ value }) =>
      resolve.mutate(
        { commandId: action.commandId, note: value.note },
        {
          onSuccess: () => {
            toast("Action resolved");
            onClose();
          },
        },
      ),
  });
  return (
    <DashboardFormDialog
      title={`Resolve: ${actionName(action.type)}`}
      description={`${action.staffName ?? "Unknown staff member"} on terminal ${action.terminalCode}, ${formatMoment(action.occurredAt, timeZone)}. ${refusalText(action).what}`}
      action="Resolve action"
      pending={resolve.isPending}
      error={resolve.error}
      onSubmit={() => void form.handleSubmit()}
      onClose={onClose}
    >
      <form.Field name="note">
        {(field) => (
          <DashboardTextField
            id="resolve-note"
            label="What was done about it"
            value={field.state.value}
            message={field.state.meta.errors[0]?.message}
            onChange={field.handleChange}
          />
        )}
      </form.Field>
    </DashboardFormDialog>
  );
}
