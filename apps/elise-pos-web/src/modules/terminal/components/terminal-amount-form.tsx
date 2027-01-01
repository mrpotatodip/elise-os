import { useForm } from "@tanstack/react-form";
import { type ReactNode, useState } from "react";

import { Button } from "#/components/ui/button";
import { cn } from "#/lib/cn";

import { AmountFormSchema } from "../schemas/terminal-amount-form.ts";
import { deleteKey, formatAmount, parseAmount, plainAmount, pressKey } from "../utils/terminal-money.ts";
import { TerminalKeypad } from "./terminal-keypad.tsx";
import { TerminalTextField } from "./terminal-text-field.tsx";

export type TerminalAmountFormProps = {
  readonly label: string;
  readonly action: string;
  readonly icon?: ReactNode;
  readonly suggestions?: readonly number[];
  // -----
  // The amount owed: the change from what is typed is shown before it is taken,
  // on the label's line so that no button moves under the finger.
  // -----
  readonly due?: number;
  // -----
  // Another field of the caller's, above the button, which takes nothing until
  // `ready`.
  // -----
  readonly before?: ReactNode;
  readonly ready?: boolean;
  // -----
  // Spaced as the screens before sign-in are, with a quieter button.
  // -----
  readonly spaced?: boolean;
  // -----
  // Draws the keys of the amount, beside the rest on a landscape screen.
  // -----
  readonly keypad?: boolean;
  readonly pending: boolean;
  readonly problem: ReactNode;
  readonly onEdit: () => void;
  readonly onSubmit: (amount: number) => void;
};

export function TerminalAmountForm(props: TerminalAmountFormProps) {
  const { label, action, icon, suggestions = [], due, spaced = false, pending, problem, onEdit, onSubmit } = props;
  const { before, ready = true, keypad = false } = props;
  // -----
  // A quick amount was tapped: a digit then starts a new amount.
  // -----
  const [quick, setQuick] = useState(false);
  const form = useForm({
    defaultValues: { amount: "" },
    validators: { onSubmit: AmountFormSchema },
    onSubmit: ({ value }) => {
      const amount = parseAmount(value.amount);
      if (amount !== null && ready) onSubmit(amount);
    },
  });
  return (
    <form
      noValidate
      className={cn(
        "relative",
        spaced ? "space-y-6" : "space-y-3",
        keypad && "landscape:grid landscape:grid-cols-2 landscape:content-start landscape:gap-x-6",
      )}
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
            keypad={keypad}
            value={field.state.value}
            message={field.state.meta.errors[0]?.message}
            onBlur={field.handleBlur}
            onChange={(value) => {
              onEdit();
              setQuick(false);
              field.handleChange(value);
            }}
          />
        )}
      </form.Field>
      <form.Subscribe selector={(state) => state.values.amount}>
        {(text) => {
          const typed = parseAmount(text);
          const empty = due !== undefined && text.trim() === "";
          const short = due !== undefined && typed !== null && typed < due;
          return (
            <>
              {suggestions.length === 0 ? null : (
                <div
                  className={cn(
                    "grid gap-2",
                    suggestions.length === 3 ? "grid-cols-3" : "grid-cols-2",
                    suggestions.length === 4 &&
                      !keypad &&
                      Math.max(...suggestions) < 1_000_000 &&
                      "md:max-lg:portrait:grid-cols-4 xl:grid-cols-4",
                    suggestions.length === 1 && "grid-cols-1",
                  )}
                >
                  {suggestions.map((amount) => (
                    <Button
                      key={amount}
                      variant="outline"
                      className="px-1 text-[15px] tabular-nums aria-pressed:border-primary dark:aria-pressed:bg-secondary"
                      aria-pressed={typed === amount}
                      onClick={() => {
                        onEdit();
                        setQuick(true);
                        form.setFieldValue("amount", plainAmount(amount));
                      }}
                    >
                      {formatAmount(amount)}
                    </Button>
                  ))}
                </div>
              )}
              {due === undefined ? null : (
                <p
                  aria-live="polite"
                  className={cn(
                    "absolute top-0 right-0 text-lg leading-5 font-semibold tabular-nums",
                    keypad && "landscape:right-[calc(50%+0.75rem)]",
                    short && "text-warning",
                  )}
                >
                  {typed === null
                    ? null
                    : short
                      ? `Short by ${formatAmount(due - typed)}`
                      : `Change to give ${formatAmount(typed - due)}`}
                </p>
              )}
              {!keypad ? null : (
                <TerminalKeypad
                  className="landscape:col-start-2 landscape:row-span-6 landscape:row-start-1"
                  onKey={(key) => {
                    onEdit();
                    setQuick(false);
                    form.setFieldValue("amount", pressKey(quick && key !== "." ? "" : text, key));
                  }}
                  onDelete={() => {
                    onEdit();
                    setQuick(false);
                    form.setFieldValue("amount", deleteKey(text));
                  }}
                />
              )}
              {before}
              {problem}
              <Button
                type="submit"
                className={cn("w-full", !spaced && "min-h-14 text-lg font-semibold")}
                disabled={pending || empty || short || !ready}
              >
                {icon}
                {action}
              </Button>
            </>
          );
        }}
      </form.Subscribe>
    </form>
  );
}
