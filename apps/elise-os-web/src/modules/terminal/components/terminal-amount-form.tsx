import { useForm } from "@tanstack/react-form";

import { Button } from "#/components/ui/button";
import { Input } from "#/components/ui/input";

import { AmountFormSchema, CountFormSchema, type AmountForm } from "../schemas/terminal-amount-form.ts";
import { parseAmount } from "../utils/terminal-money.ts";

const EMPTY: AmountForm = { amount: "", reason: "" };

type TextFieldProps = {
  readonly title: string;
  readonly inputMode: "decimal" | "text";
  readonly value: string;
  readonly message: string | undefined;
  readonly onBlur: () => void;
  readonly onChange: (value: string) => void;
};

function TextField({ title, inputMode, value, message, onBlur, onChange }: TextFieldProps) {
  return (
    <label className="block space-y-2">
      <span className="block font-medium">{title}</span>
      <Input
        value={value}
        onBlur={onBlur}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={message !== undefined}
        inputMode={inputMode}
        autoComplete="off"
      />
      {message === undefined ? null : <span className="block text-destructive">{message}</span>}
    </label>
  );
}

export type TerminalAmountFormProps = {
  readonly label: string;
  readonly action: string;
  readonly withReason?: boolean;
  readonly pending: boolean;
  readonly onSubmit: (amount: number, reason: string) => void;
};

export function TerminalAmountForm({ label, action, withReason, pending, onSubmit }: TerminalAmountFormProps) {
  const form = useForm({
    defaultValues: EMPTY,
    validators: { onSubmit: withReason ? CountFormSchema : AmountFormSchema },
    onSubmit: ({ value }) => {
      const amount = parseAmount(value.amount);
      if (amount !== null) onSubmit(amount, value.reason);
    },
  });
  return (
    <form
      noValidate
      className="space-y-3"
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
    >
      <form.Field name="amount">
        {(field) => (
          <TextField
            title={label}
            inputMode="decimal"
            value={field.state.value}
            message={field.state.meta.errors[0]?.message}
            onBlur={field.handleBlur}
            onChange={field.handleChange}
          />
        )}
      </form.Field>
      {withReason ? (
        <form.Field name="reason">
          {(field) => (
            <TextField
              title="Reason"
              inputMode="text"
              value={field.state.value}
              message={field.state.meta.errors[0]?.message}
              onBlur={field.handleBlur}
              onChange={field.handleChange}
            />
          )}
        </form.Field>
      ) : null}
      <Button type="submit" className="w-full" disabled={pending}>
        {action}
      </Button>
    </form>
  );
}
