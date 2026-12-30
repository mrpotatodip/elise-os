import { Checkbox } from "#/components/ui/checkbox";

export type DashboardCheckboxFieldProps = {
  readonly id: string;
  readonly label: string;
  readonly checked: boolean;
  readonly disabled?: boolean;
  readonly onChange: (checked: boolean) => void;
};

export function DashboardCheckboxField({ id, label, checked, disabled, onChange }: DashboardCheckboxFieldProps) {
  return (
    <label htmlFor={id} className="flex items-start gap-3 text-sm">
      <Checkbox id={id} checked={checked} disabled={disabled} onCheckedChange={onChange} />
      {label}
    </label>
  );
}
