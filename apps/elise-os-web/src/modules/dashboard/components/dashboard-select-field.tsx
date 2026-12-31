import { Field } from "#/components/ui/field";
import { OptionSelect } from "#/components/ui/select";

export type DashboardSelectFieldProps = {
  readonly id: string;
  readonly label: string;
  readonly value: string;
  readonly options: readonly { readonly value: string; readonly label: string }[];
  readonly message?: string | undefined;
  readonly onChange: (value: string) => void;
};

export function DashboardSelectField({ id, label, value, options, message, onChange }: DashboardSelectFieldProps) {
  return (
    <Field id={id} label={label} message={message}>
      <OptionSelect
        id={id}
        options={options}
        value={value}
        onValueChange={onChange}
        aria-invalid={message !== undefined}
        aria-describedby={message === undefined ? undefined : `${id}-error`}
      />
    </Field>
  );
}
