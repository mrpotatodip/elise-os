import { useForm } from "@tanstack/react-form";

import { Alert } from "#/components/ui/alert";
import { Button } from "#/components/ui/button";
import { Dialog, DialogBody, DialogContent, DialogHeader, DialogTitle } from "#/components/ui/dialog";

import { useDashboardResolveSyncAction } from "../hooks/use-dashboard-sync-actions.ts";
import { DashboardResolveFormSchema } from "../schemas/dashboard-resolve-form.ts";
import { dashboardProblem } from "../utils/dashboard-problems.ts";
import { DashboardTextField } from "./dashboard-text-field.tsx";

export type DashboardResolveDialogProps = {
  readonly storeId: string;
  readonly commandId: string;
  readonly onClose: () => void;
};

export function DashboardResolveDialog({ storeId, commandId, onClose }: DashboardResolveDialogProps) {
  const resolve = useDashboardResolveSyncAction(storeId);
  const form = useForm({
    defaultValues: { note: "" },
    validators: { onSubmit: DashboardResolveFormSchema },
    onSubmit: ({ value }) => resolve.mutate({ commandId, note: value.note }, { onSuccess: onClose }),
  });
  return (
    <Dialog open onOpenChange={(open) => (open ? undefined : onClose())}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Resolve action</DialogTitle>
        </DialogHeader>
        <DialogBody>
          <form
            noValidate
            className="grid gap-5"
            onSubmit={(event) => {
              event.preventDefault();
              void form.handleSubmit();
            }}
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
            {resolve.error === null ? null : <Alert>{dashboardProblem(resolve.error)}</Alert>}
            <Button type="submit" size="large" disabled={resolve.isPending}>
              {resolve.isPending ? "Please wait…" : "Resolve"}
            </Button>
          </form>
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}
