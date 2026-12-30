import { useForm } from "@tanstack/react-form";

import { Button } from "#/components/ui/button";

import { AmountFormSchema, CountFormSchema, type AmountForm } from "../schemas/terminal-amount-form.ts";
import { formatAmount, parseAmount } from "../utils/terminal-money.ts";
import { TerminalTextField } from "./terminal-text-field.tsx";

const EMPTY: AmountForm = { amount: "", reason: "" };

export type TerminalAmountFormProps = {
  readonly label: string;
  readonly action: string;
  readonly withReason?: boolean;
  readonly suggestions?: readonly number[];
  readonly pending: boolean;
  readonly onSubmit: (amount: number, reason: string) => void;
};

export function TerminalAmountForm(props: TerminalAmountFormProps) {
  const { label, action, withReason, suggestions = [], pending, onSubmit } = props;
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
          <TerminalTextField
            title={label}
            inputMode="decimal"
            value={field.state.value}
            message={field.state.meta.errors[0]?.message}
            onBlur={field.handleBlur}
            onChange={field.handleChange}
          />
        )}
      </form.Field>
      {suggestions.length === 0 ? null : (
        <div className="grid grid-cols-2 gap-2">
          {suggestions.map((amount) => (
            <Button key={amount} variant="secondary" onClick={() => form.setFieldValue("amount", formatAmount(amount))}>
              {formatAmount(amount)}
            </Button>
          ))}
        </div>
      )}
      {withReason ? (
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
      ) : null}
      <Button type="submit" className="w-full" disabled={pending}>
        {action}
      </Button>
    </form>
  );
}
