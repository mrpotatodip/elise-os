import { useForm } from "@tanstack/react-form";
import type { ReactNode } from "react";

import { Button } from "#/components/ui/button";

import { VoidFormSchema } from "../schemas/terminal-void-form.ts";
import { TerminalTextField } from "./terminal-text-field.tsx";

export type TerminalVoidFormProps = {
  readonly action: string;
  readonly keepLabel: string;
  readonly pending: boolean;
  readonly problem: ReactNode;
  readonly onSubmit: (reason: string) => void;
  readonly onCancel: () => void;
};

// -----
// The usual reasons, to tap in place of typing. Any other reason is typed.
// -----
const REASONS = ["By mistake", "Changed mind"] as const;

export function TerminalVoidForm(props: TerminalVoidFormProps) {
  const { action, keepLabel, pending, problem, onSubmit, onCancel } = props;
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
          <>
            <TerminalTextField
              title="Reason"
              inputMode="text"
              value={field.state.value}
              message={field.state.meta.errors[0]?.message}
              onBlur={field.handleBlur}
              onChange={field.handleChange}
            />
            <div className="grid grid-cols-2 gap-2 pb-3">
              {REASONS.map((reason) => (
                <Button
                  key={reason}
                  variant="outline"
                  className="px-1 text-[15px] whitespace-nowrap aria-pressed:border-primary dark:aria-pressed:bg-secondary"
                  aria-pressed={field.state.value === reason}
                  onClick={() => field.handleChange(reason)}
                >
                  {reason}
                </Button>
              ))}
            </div>
          </>
        )}
      </form.Field>
      {problem}
      <div className="grid grid-cols-2 gap-2">
        <Button variant="outline" onClick={onCancel}>
          {keepLabel}
        </Button>
        <Button type="submit" disabled={pending}>
          {action}
        </Button>
      </div>
    </form>
  );
}
