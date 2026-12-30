import { useForm } from "@tanstack/react-form";

import type { Caddie } from "@repo/contracts";

import { Alert } from "#/components/ui/alert";
import { Button } from "#/components/ui/button";
import { Dialog, DialogBody, DialogContent, DialogHeader, DialogTitle } from "#/components/ui/dialog";
import { DashboardTextField, dashboardProblem } from "#/modules/dashboard";

import { useGolfCaddieActions } from "../hooks/use-golf-caddies.ts";
import { GolfCaddieFormSchema } from "../schemas/golf-caddie-form.ts";

export type GolfCaddieDialogProps = {
  readonly send: typeof fetch;
  readonly caddie?: Caddie;
  readonly onClose: () => void;
};

export function GolfCaddieDialog({ send, caddie, onClose }: GolfCaddieDialogProps) {
  const { addCaddie, changeCaddie } = useGolfCaddieActions(send);
  const form = useForm({
    defaultValues: { number: caddie?.number ?? "", name: caddie?.name ?? "" },
    validators: { onSubmit: GolfCaddieFormSchema },
    onSubmit: ({ value }) =>
      caddie === undefined
        ? addCaddie.mutate(value, { onSuccess: onClose })
        : changeCaddie.mutate({ caddieId: caddie.id, change: value }, { onSuccess: onClose }),
  });
  const failure = addCaddie.error ?? changeCaddie.error;
  const pending = addCaddie.isPending || changeCaddie.isPending;
  return (
    <Dialog open onOpenChange={(open) => (open ? undefined : onClose())}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{caddie === undefined ? "Add caddie" : "Edit caddie"}</DialogTitle>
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
            <form.Field name="number">
              {(field) => (
                <DashboardTextField
                  id="caddie-number"
                  label="Caddie number"
                  value={field.state.value}
                  message={field.state.meta.errors[0]?.message}
                  onChange={field.handleChange}
                />
              )}
            </form.Field>
            <form.Field name="name">
              {(field) => (
                <DashboardTextField
                  id="caddie-name"
                  label="Name"
                  value={field.state.value}
                  message={field.state.meta.errors[0]?.message}
                  onChange={field.handleChange}
                />
              )}
            </form.Field>
            {failure === null ? null : <Alert>{dashboardProblem(failure)}</Alert>}
            <Button type="submit" size="large" disabled={pending}>
              {pending ? "Please wait…" : "Save"}
            </Button>
          </form>
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}
