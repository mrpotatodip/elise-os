import { useForm } from "@tanstack/react-form";
import { type ReactNode, useId } from "react";
import type { z } from "zod";

import { Button } from "#/components/ui/button";
import { Input } from "#/components/ui/input";

export type GolfNumberFormProps = {
  readonly label: string;
  readonly saveLabel: string;
  readonly value: string;
  readonly maxLength: number;
  readonly schema: z.ZodType<{ value: string }, { value: string }>;
  readonly disabled: boolean;
  readonly problem: ReactNode;
  readonly onEdit: () => void;
  readonly onSave: (value: string) => void;
};

// -----
// One short number of a passport, typed and saved on its own.
// -----
export function GolfNumberForm(props: GolfNumberFormProps) {
  const { label, saveLabel, value, maxLength, schema, disabled, problem, onEdit, onSave } = props;
  const id = useId();
  const form = useForm({
    defaultValues: { value },
    validators: { onSubmit: schema },
    onSubmit: ({ value: typed }) => onSave(typed.value.trim()),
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
      <form.Field name="value">
        {(field) => {
          const message = field.state.meta.errors[0]?.message;
          return (
            <>
              <label htmlFor={id} className="block text-sm font-medium">
                {label}
              </label>
              <span className="flex gap-2">
                <Input
                  id={id}
                  maxLength={maxLength}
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
                  aria-label={saveLabel}
                  className="w-28 shrink-0 whitespace-nowrap"
                  disabled={disabled}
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
