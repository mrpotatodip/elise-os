import { useForm } from "@tanstack/react-form";

import type { PermissionRole } from "@repo/contracts";
import { grantablePermissions } from "@repo/modules";

import { useDashboardRoleActions } from "../hooks/use-dashboard-roles.ts";
import { useDashboardMe } from "../hooks/use-dashboard.ts";
import { DashboardRoleFormSchema } from "../schemas/dashboard-role-form.ts";
import { permissionAreas } from "../utils/dashboard-permission-areas.ts";
import { permissionLabel } from "../utils/dashboard-permissions.ts";
import { DashboardCheckboxField } from "./dashboard-checkbox-field.tsx";
import { DashboardFormDialog } from "./dashboard-form-dialog.tsx";
import { DashboardTextField } from "./dashboard-text-field.tsx";

export type DashboardRoleDialogProps = {
  readonly role?: PermissionRole;
  readonly onClose: () => void;
};

// -----
// A permission the signed-in staff member lacks cannot be ticked (ADR 0027).
// -----
export function DashboardRoleDialog({ role, onClose }: DashboardRoleDialogProps) {
  const { addRole, updateRole } = useDashboardRoleActions();
  const me = useDashboardMe().data;
  const held = me?.permissions ?? [];
  const form = useForm({
    defaultValues: { name: role?.name ?? "", permissions: role?.permissions ?? [] },
    validators: { onSubmit: DashboardRoleFormSchema },
    onSubmit: ({ value }) => {
      if (role === undefined) addRole.mutate(value, { onSuccess: onClose });
      else updateRole.mutate({ roleId: role.id, body: value }, { onSuccess: onClose });
    },
  });
  return (
    <DashboardFormDialog
      title={role === undefined ? "Add permission role" : `Edit ${role.name}`}
      action={role === undefined ? "Add role" : "Save changes"}
      wide
      pending={addRole.isPending || updateRole.isPending}
      error={addRole.error ?? updateRole.error}
      onSubmit={() => void form.handleSubmit()}
      onClose={onClose}
    >
      <form.Field name="name">
        {(field) => (
          <DashboardTextField
            id="role-name"
            label="Name"
            value={field.state.value}
            message={field.state.meta.errors[0]?.message}
            onChange={field.handleChange}
          />
        )}
      </form.Field>
      <form.Field name="permissions">
        {(field) => (
          <div className="grid gap-5 sm:grid-cols-2">
            {permissionAreas(grantablePermissions(me?.modules ?? [])).map(([area, permissions]) => (
              <fieldset key={area} className="grid content-start gap-2">
                <legend className="mb-2 text-sm font-semibold">{area}</legend>
                {permissions.map((permission) => (
                  <DashboardCheckboxField
                    key={permission}
                    id={`role-${permission}`}
                    label={permissionLabel(permission)}
                    checked={field.state.value.includes(permission)}
                    disabled={!held.includes(permission)}
                    onChange={(on) =>
                      field.handleChange(
                        on
                          ? [...field.state.value, permission]
                          : field.state.value.filter((each) => each !== permission),
                      )
                    }
                  />
                ))}
              </fieldset>
            ))}
          </div>
        )}
      </form.Field>
    </DashboardFormDialog>
  );
}
