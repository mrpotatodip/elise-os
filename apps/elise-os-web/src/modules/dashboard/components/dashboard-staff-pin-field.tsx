import { Field } from "#/components/ui/field";
import { Input } from "#/components/ui/input";

export type DashboardStaffPinFieldProps = {
  readonly value: string;
  readonly onChange: (pin: string) => void;
  readonly message: string | undefined;
};

export function DashboardStaffPinField({ value, onChange, message }: DashboardStaffPinFieldProps) {
  return (
    <Field id="staff-pin" label="Staff PIN (4 to 6 digits)" message={message}>
      <Input
        id="staff-pin"
        density="compact"
        type="password"
        inputMode="numeric"
        autoComplete="off"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={message !== undefined}
        aria-describedby={message === undefined ? undefined : "staff-pin-error"}
      />
    </Field>
  );
}
