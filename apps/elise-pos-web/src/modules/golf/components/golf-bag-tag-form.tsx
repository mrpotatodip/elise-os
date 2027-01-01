import { useForm } from "@tanstack/react-form";
import { type ReactNode, useId } from "react";

import { Button } from "#/components/ui/button";
import { Input } from "#/components/ui/input";

import { BagTagFormSchema } from "../schemas/golf-passport-form.ts";

export type GolfBagTagFormProps = {
  readonly bagTag: string;
  readonly pending: boolean;
  readonly problem: ReactNode;
  readonly onEdit: () => void;
  readonly onSave: (bagTag: string) => void;
};

export function GolfBagTagForm({ bagTag, pending, problem, onEdit, onSave }: GolfBagTagFormProps) {
  const id = useId();
  const form = useForm({
    defaultValues: { bagTag },
    validators: { onSubmit: BagTagFormSchema },
    onSubmit: ({ value }) => onSave(value.bagTag.trim()),
  });

  return (
    <form
      noValidate
      className="space-y-1"
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
    >
      <form.Field name="bagTag">
        {(field) => {
          const message = field.state.meta.errors[0]?.message;
          return (
            <>
              <label htmlFor={id} className="block text-sm font-medium">
                Bag tag
              </label>
              <span className="flex gap-2">
                <Input
                  id={id}
                  maxLength={64}
                  autoComplete="off"
                  value={field.state.value}
                  onChange={(event) => {
                    onEdit();
                    field.handleChange(event.target.value);
                  }}
                  aria-invalid={message !== undefined}
                  aria-describedby={message === undefined ? undefined : `${id}-error`}
                />
                <Button
                  type="submit"
                  variant="outline"
                  aria-label="Save bag tag"
                  className="w-28 shrink-0 whitespace-nowrap"
                  disabled={pending}
                >
                  Save
                </Button>
              </span>
              {message === undefined ? null : (
                <span id={`${id}-error`} role="alert" className="block text-sm text-status-danger">
                  {message}
                </span>
              )}
            </>
          );
        }}
      </form.Field>
      {problem}
    </form>
  );
}
