import { useForm } from "@tanstack/react-form";

import type { Holiday } from "@repo/contracts";

import { Alert } from "#/components/ui/alert";
import { Button } from "#/components/ui/button";
import { Dialog, DialogBody, DialogContent, DialogHeader, DialogTitle } from "#/components/ui/dialog";

import { useDashboardStoreSettingsActions } from "../hooks/use-dashboard-store-settings.ts";
import { DashboardHolidayFormSchema } from "../schemas/dashboard-store-settings-forms.ts";
import { dashboardProblem } from "../utils/dashboard-problems.ts";
import { DashboardTextField } from "./dashboard-text-field.tsx";

export type DashboardHolidayDialogProps = {
  readonly storeId: string;
  readonly holiday?: Holiday;
  readonly onClose: () => void;
};

export function DashboardHolidayDialog({ storeId, holiday, onClose }: DashboardHolidayDialogProps) {
  const { setHoliday } = useDashboardStoreSettingsActions();
  const form = useForm({
    defaultValues: { date: holiday?.date ?? "", name: holiday?.name ?? "" },
    validators: { onSubmit: DashboardHolidayFormSchema },
    onSubmit: ({ value }) => setHoliday.mutate({ storeId, holiday: value }, { onSuccess: onClose }),
  });
  return (
    <Dialog open onOpenChange={(open) => (open ? undefined : onClose())}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{holiday === undefined ? "Add holiday" : "Rename holiday"}</DialogTitle>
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
            <form.Field name="date">
              {(field) => (
                <DashboardTextField
                  id="holiday-date"
                  label="Date"
                  type="date"
                  disabled={holiday !== undefined}
                  value={field.state.value}
                  message={field.state.meta.errors[0]?.message}
                  onChange={field.handleChange}
                />
              )}
            </form.Field>
            <form.Field name="name">
              {(field) => (
                <DashboardTextField
                  id="holiday-name"
                  label="Name"
                  value={field.state.value}
                  message={field.state.meta.errors[0]?.message}
                  onChange={field.handleChange}
                />
              )}
            </form.Field>
            {setHoliday.error === null ? null : <Alert>{dashboardProblem(setHoliday.error)}</Alert>}
            <Button type="submit" size="large" disabled={setHoliday.isPending}>
              {setHoliday.isPending ? "Please wait…" : "Save"}
            </Button>
          </form>
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}
