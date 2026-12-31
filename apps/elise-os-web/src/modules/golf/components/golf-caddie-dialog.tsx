import { useForm } from "@tanstack/react-form";

import type { Caddie } from "@repo/contracts";

import { DashboardFormDialog, DashboardTextField } from "#/modules/dashboard";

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
  return (
    <DashboardFormDialog
      title={caddie === undefined ? "Add caddie" : `Edit ${caddie.name}`}
      action={caddie === undefined ? "Add caddie" : "Save changes"}
      pending={addCaddie.isPending || changeCaddie.isPending}
      error={addCaddie.error ?? changeCaddie.error}
      onSubmit={() => void form.handleSubmit()}
      onClose={onClose}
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
    </DashboardFormDialog>
  );
}
