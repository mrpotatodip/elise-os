import { useForm } from "@tanstack/react-form";

import { Button } from "#/components/ui/button";
import { Input } from "#/components/ui/input";

import { BagTagFormSchema } from "../schemas/golf-passport-form.ts";

export type GolfBagTagFormProps = {
  readonly bagTag: string;
  readonly pending: boolean;
  readonly onSave: (bagTag: string) => void;
};

export function GolfBagTagForm({ bagTag, pending, onSave }: GolfBagTagFormProps) {
  const form = useForm({
    defaultValues: { bagTag },
    validators: { onSubmit: BagTagFormSchema },
    onSubmit: ({ value }) => onSave(value.bagTag.trim()),
  });

  return (
    <form
      noValidate
      className="pt-2"
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
    >
      <form.Field name="bagTag">
        {(field) => {
          const message = field.state.meta.errors[0]?.message;
          return (
            <label className="block space-y-1">
              <span className="block text-sm font-medium">Bag tag</span>
              <Input
                className="min-h-12"
                maxLength={64}
                autoComplete="off"
                value={field.state.value}
                onChange={(event) => field.handleChange(event.target.value)}
                aria-invalid={message !== undefined}
              />
              {message === undefined ? null : <span className="block text-destructive">{message}</span>}
            </label>
          );
        }}
      </form.Field>
      <Button type="submit" variant="secondary" className="mt-2" disabled={pending}>
        Save bag tag
      </Button>
    </form>
  );
}
