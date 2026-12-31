import { useId } from "react";

import { Input } from "#/components/ui/input";

export type TerminalTextFieldProps = {
  readonly title: string;
  readonly hint?: string;
  readonly autoFocus?: boolean;
  readonly inputMode: "decimal" | "text";
  readonly value: string;
  readonly message: string | undefined;
  readonly onBlur: () => void;
  readonly onChange: (value: string) => void;
};

export function TerminalTextField(props: TerminalTextFieldProps) {
  const { title, hint, autoFocus = false, inputMode, value, message, onBlur, onChange } = props;
  const hintId = useId();
  return (
    <div className="space-y-1">
      <label className="block space-y-1">
        <span className="block text-sm font-medium">{title}</span>
        <Input
          autoFocus={autoFocus}
          value={value}
          onBlur={onBlur}
          onChange={(event) => onChange(event.target.value)}
          aria-invalid={message !== undefined}
          aria-describedby={hint === undefined ? undefined : hintId}
          inputMode={inputMode}
          autoComplete="off"
        />
        {message === undefined ? null : <span className="block text-sm text-status-danger">{message}</span>}
      </label>
      {hint === undefined ? null : (
        <p id={hintId} className="text-sm text-muted-foreground">
          {hint}
        </p>
      )}
    </div>
  );
}
