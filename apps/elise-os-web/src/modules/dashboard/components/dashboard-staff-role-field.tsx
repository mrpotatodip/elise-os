import { Alert } from "#/components/ui/alert";
import { Field } from "#/components/ui/field";
import { OptionSelect } from "#/components/ui/select";

import { useDashboardRoles } from "../hooks/use-dashboard-roles.ts";
import { dashboardProblem } from "../utils/dashboard-problems.ts";

export type DashboardStaffRoleFieldProps = {
  readonly value: string;
  readonly onChange: (roleId: string) => void;
  readonly message: string | undefined;
};

export function DashboardStaffRoleField({ value, onChange, message }: DashboardStaffRoleFieldProps) {
  const roles = useDashboardRoles();
  return (
    <>
      <Field id="staff-role" label="Role" message={message}>
        <OptionSelect
          id="staff-role"
          options={[
            { value: "", label: roles.isPending ? "Loading…" : "Pick a role" },
            ...(roles.data ?? []).map((role) => ({ value: role.id, label: role.name })),
          ]}
          value={value}
          onValueChange={onChange}
          aria-invalid={message !== undefined}
          aria-describedby={message === undefined ? undefined : "staff-role-error"}
        />
      </Field>
      {roles.error === null ? null : <Alert variant="destructive">{dashboardProblem(roles.error)}</Alert>}
    </>
  );
}
