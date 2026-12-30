import { useForm } from "@tanstack/react-form";

import { Button } from "#/components/ui/button";

import { VoidFormSchema } from "../schemas/terminal-void-form.ts";
import { TerminalTextField } from "./terminal-text-field.tsx";

export type TerminalVoidFormProps = {
  readonly action: string;
  readonly pending: boolean;
  readonly onSubmit: (reason: string) => void;
  readonly onCancel: () => void;
};

export function TerminalVoidForm({ action, pending, onSubmit, onCancel }: TerminalVoidFormProps) {
  const form = useForm({
    defaultValues: { reason: "" },
    validators: { onSubmit: VoidFormSchema },
    onSubmit: ({ value }) => onSubmit(value.reason),
  });
  return (
    <form
      noValidate
      className="w-full space-y-3"
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
    >
      <form.Field name="reason">
        {(field) => (
          <TerminalTextField
            title="Reason"
            inputMode="text"
            value={field.state.value}
            message={field.state.meta.errors[0]?.message}
            onBlur={field.handleBlur}
            onChange={field.handleChange}
          />
        )}
      </form.Field>
      <div className="grid grid-cols-2 gap-2">
        <Button variant="secondary" onClick={onCancel}>
          Keep
        </Button>
        <Button type="submit" disabled={pending}>
          {action}
        </Button>
      </div>
    </form>
  );
}
