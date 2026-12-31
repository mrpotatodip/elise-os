import { useForm } from "@tanstack/react-form";

import type { StoreListItem } from "@repo/contracts";

import { useDashboardTerminalActions } from "../hooks/use-dashboard-terminals.ts";
import { DashboardTerminalFormSchema } from "../schemas/dashboard-terminal-form.ts";
import { formatMoment } from "../utils/dashboard-moments.ts";
import { DashboardFormDialog } from "./dashboard-form-dialog.tsx";
import { DashboardTextField } from "./dashboard-text-field.tsx";

export type DashboardTerminalDialogProps = {
  readonly store: StoreListItem;
  readonly onClose: () => void;
};

// -----
// The pairing code is in this dialog's answer only: the API keeps its hash, so
// closing the dialog is the last anyone sees of it.
// -----
export function DashboardTerminalDialog({ store, onClose }: DashboardTerminalDialogProps) {
  const { addTerminal } = useDashboardTerminalActions(store.id);
  const form = useForm({
    defaultValues: { code: "" },
    validators: { onSubmit: DashboardTerminalFormSchema },
    onSubmit: ({ value }) => addTerminal.mutate({ storeId: store.id, code: value.code }),
  });
  const made = addTerminal.data;
  if (made !== undefined) {
    return (
      <DashboardFormDialog
        title="Pairing code"
        description={`Enter this code on the tablet for terminal ${made.code} at ${store.name} before ${formatMoment(made.pairingExpiresAt, store.timezone)}. It is shown only now.`}
        action="Done"
        cancel={null}
        keepOpen
        onSubmit={onClose}
        onClose={onClose}
      >
        <p className="text-center font-mono text-3xl font-semibold tracking-widest">{made.pairingCode}</p>
      </DashboardFormDialog>
    );
  }
  return (
    <DashboardFormDialog
      title="Add terminal"
      description={`A tablet that sells at ${store.name}.`}
      action="Add terminal"
      pending={addTerminal.isPending}
      error={addTerminal.error}
      onSubmit={() => void form.handleSubmit()}
      onClose={onClose}
    >
      <form.Field name="code">
        {(field) => (
          <DashboardTextField
            id="terminal-code"
            label="Terminal code, such as FD1. It starts every order number."
            value={field.state.value}
            message={field.state.meta.errors[0]?.message}
            onChange={field.handleChange}
          />
        )}
      </form.Field>
    </DashboardFormDialog>
  );
}
