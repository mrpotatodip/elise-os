import { Alert } from "#/components/ui/alert";
import { Field } from "#/components/ui/field";
import { Select } from "#/components/ui/select";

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
        <Select
          id="staff-role"
          density="compact"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          aria-invalid={message !== undefined}
          aria-describedby={message === undefined ? undefined : "staff-role-error"}
        >
          <option value="">{roles.isPending ? "Loading…" : "Pick a role"}</option>
          {roles.data?.map((role) => (
            <option key={role.id} value={role.id}>
              {role.name}
            </option>
          ))}
        </Select>
      </Field>
      {roles.error === null ? null : <Alert>{dashboardProblem(roles.error)}</Alert>}
    </>
  );
}
