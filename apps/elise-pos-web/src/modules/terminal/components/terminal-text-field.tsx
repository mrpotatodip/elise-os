import { useId, useState } from "react";

import { Input } from "#/components/ui/input";
import { cn } from "#/lib/cn";

import { formatAmount, groupTyped, parseAmount } from "../utils/terminal-money.ts";

export type TerminalTextFieldProps = {
  readonly title: string;
  readonly hint?: string;
  readonly autoFocus?: boolean;
  readonly inputMode: "decimal" | "text";
  // -----
  // The screen has its own keys for this amount, so the device shows none.
  // -----
  readonly keypad?: boolean;
  readonly value: string;
  readonly message: string | undefined;
  readonly onBlur: () => void;
  readonly onChange: (value: string) => void;
};

export function TerminalTextField(props: TerminalTextFieldProps) {
  const { title, hint, autoFocus = false, inputMode, keypad = false, value, message, onBlur, onChange } = props;
  const hintId = useId();
  const messageId = useId();
  // -----
  // An amount reads as every other amount does, "5,000.00", once the field is
  // left. While it is edited only its thousands are grouped.
  // -----
  const [editing, setEditing] = useState(false);
  const amount = inputMode === "decimal" && !editing && !keypad ? parseAmount(value) : null;
  return (
    <div className="space-y-1">
      <label className="block space-y-2">
        <span className="block text-sm font-medium">{title}</span>
        <Input
          className={cn(
            inputMode === "decimal" && "min-h-14 text-xl font-semibold tabular-nums placeholder:font-medium",
          )}
          placeholder={inputMode === "decimal" ? "0.00" : undefined}
          autoFocus={autoFocus}
          value={amount === null ? value : formatAmount(amount)}
          onFocus={() => setEditing(true)}
          onBlur={() => {
            setEditing(false);
            onBlur();
          }}
          onChange={(event) => {
            const typed = event.target.value;
            onChange(inputMode === "decimal" ? groupTyped(typed, value) : typed);
          }}
          aria-invalid={message !== undefined}
          aria-describedby={message !== undefined ? messageId : hint === undefined ? undefined : hintId}
          inputMode={keypad ? "none" : inputMode}
          autoComplete="off"
        />
      </label>
      {message === undefined ? null : (
        <p id={messageId} role="alert" className="text-sm text-status-danger">
          {message}
        </p>
      )}
      {hint === undefined ? null : (
        <p id={hintId} className="text-sm text-muted-foreground">
          {hint}
        </p>
      )}
    </div>
  );
}
