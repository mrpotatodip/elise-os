import { Field } from "#/components/ui/field";
import { Input } from "#/components/ui/input";

export type DashboardTextFieldProps = {
  readonly id: string;
  readonly label: string;
  readonly value: string;
  readonly message?: string | undefined;
  readonly disabled?: boolean;
  readonly type?: "text" | "date" | "time" | "datetime-local";
  readonly onChange: (value: string) => void;
};

export function DashboardTextField({ id, label, value, message, disabled, type, onChange }: DashboardTextFieldProps) {
  return (
    <Field id={id} label={label} message={message}>
      <Input
        id={id}
        type={type}
        density="compact"
        autoComplete="off"
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={message !== undefined}
        aria-describedby={message === undefined ? undefined : `${id}-error`}
      />
    </Field>
  );
}
