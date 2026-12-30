import { useForm } from "@tanstack/react-form";

import { Button } from "#/components/ui/button";
import { Field } from "#/components/ui/field";
import { Input } from "#/components/ui/input";

import { OutletFormSchema } from "../schemas/golf-outlet-form.ts";

export type GolfOutletFormProps = {
  readonly pending: boolean;
  readonly onAdd: (name: string) => Promise<void>;
};

export function GolfOutletForm({ pending, onAdd }: GolfOutletFormProps) {
  const form = useForm({
    defaultValues: { name: "" },
    validators: { onSubmit: OutletFormSchema },
    onSubmit: async ({ value, formApi }) => {
      await onAdd(value.name.trim());
      formApi.reset();
    },
  });

  return (
    <form
      noValidate
      className="flex flex-wrap items-end gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
    >
      <form.Field name="name">
        {(field) => {
          const message = field.state.meta.errors[0]?.message;
          return (
            <Field id="outlet-name" label="Outlet name" message={message}>
              <Input
                id="outlet-name"
                density="compact"
                maxLength={64}
                autoComplete="off"
                value={field.state.value}
                onChange={(event) => field.handleChange(event.target.value)}
                aria-invalid={message !== undefined}
                aria-describedby={message === undefined ? undefined : "outlet-name-error"}
              />
            </Field>
          );
        }}
      </form.Field>
      <Button type="submit" size="large" disabled={pending}>
        Add outlet
      </Button>
    </form>
  );
}
