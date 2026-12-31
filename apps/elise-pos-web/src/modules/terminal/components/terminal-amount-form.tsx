import { useForm } from "@tanstack/react-form";
import type { ReactNode } from "react";

import { Button } from "#/components/ui/button";

import { AmountFormSchema } from "../schemas/terminal-amount-form.ts";
import { formatAmount, parseAmount, plainAmount } from "../utils/terminal-money.ts";
import { TerminalTextField } from "./terminal-text-field.tsx";

export type TerminalAmountFormProps = {
  readonly label: string;
  readonly action: string;
  readonly suggestions?: readonly number[];
  // -----
  // The amount owed: the change from what is typed is shown before it is taken.
  // -----
  readonly due?: number;
  readonly pending: boolean;
  readonly problem: ReactNode;
  readonly onEdit: () => void;
  readonly onSubmit: (amount: number) => void;
};

export function TerminalAmountForm(props: TerminalAmountFormProps) {
  const { label, action, suggestions = [], due, pending, problem, onEdit, onSubmit } = props;
  const form = useForm({
    defaultValues: { amount: "" },
    validators: { onSubmit: AmountFormSchema },
    onSubmit: ({ value }) => {
      const amount = parseAmount(value.amount);
      if (amount !== null) onSubmit(amount);
    },
  });
  return (
    <form
      noValidate
      className="space-y-2"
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
            onChange={(value) => {
              onEdit();
              field.handleChange(value);
            }}
          />
        )}
      </form.Field>
      {suggestions.length === 0 ? null : (
        <div className="grid grid-cols-3 gap-2">
          {suggestions.map((amount) => (
            <Button
              key={amount}
              variant="secondary"
              className="px-1"
              onClick={() => {
                onEdit();
                form.setFieldValue("amount", plainAmount(amount));
              }}
            >
              {formatAmount(amount)}
            </Button>
          ))}
        </div>
      )}
      {due === undefined ? null : (
        <form.Subscribe selector={(state) => parseAmount(state.values.amount)}>
          {(typed) =>
            typed === null || typed < due ? null : (
              <p className="text-lg font-semibold tabular-nums">Change to give {formatAmount(typed - due)}</p>
            )
          }
        </form.Subscribe>
      )}
      {problem}
      <Button type="submit" className="w-full" disabled={pending}>
        {action}
      </Button>
    </form>
  );
}
