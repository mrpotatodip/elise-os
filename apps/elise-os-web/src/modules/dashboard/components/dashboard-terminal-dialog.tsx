import { useForm } from "@tanstack/react-form";

import type { CreatedTerminal, StoreListItem } from "@repo/contracts";

import { Alert } from "#/components/ui/alert";
import { Button } from "#/components/ui/button";
import { Dialog, DialogBody, DialogContent, DialogHeader, DialogTitle } from "#/components/ui/dialog";

import { useDashboardTerminalActions } from "../hooks/use-dashboard-terminals.ts";
import { DashboardTerminalFormSchema } from "../schemas/dashboard-terminal-form.ts";
import { dashboardProblem } from "../utils/dashboard-problems.ts";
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
  return (
    <Dialog open onOpenChange={(open) => (open ? undefined : onClose())}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{addTerminal.data === undefined ? "Add terminal" : "Pairing code"}</DialogTitle>
        </DialogHeader>
        <DialogBody>
          {addTerminal.data === undefined ? (
            <form
              noValidate
              className="grid gap-5"
              onSubmit={(event) => {
                event.preventDefault();
                void form.handleSubmit();
              }}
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
              {addTerminal.error === null ? null : <Alert>{dashboardProblem(addTerminal.error)}</Alert>}
              <Button type="submit" size="large" disabled={addTerminal.isPending}>
                {addTerminal.isPending ? "Please wait…" : "Add terminal"}
              </Button>
            </form>
          ) : (
            <PairingCode terminal={addTerminal.data} timeZone={store.timezone} onDone={onClose} />
          )}
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}

type PairingCodeProps = {
  readonly terminal: CreatedTerminal;
  readonly timeZone: string;
  readonly onDone: () => void;
};

function PairingCode({ terminal, timeZone, onDone }: PairingCodeProps) {
  const expires = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short", timeZone }).format(
    new Date(terminal.pairingExpiresAt),
  );
  return (
    <div className="grid gap-4">
      <p className="text-center font-mono text-3xl font-semibold tracking-widest">{terminal.pairingCode}</p>
      <p className="text-sm text-muted-foreground">
        Enter this code on the tablet for terminal {terminal.code} before {expires}. It is shown only now.
      </p>
      <Button size="large" onClick={onDone}>
        Done
      </Button>
    </div>
  );
}
