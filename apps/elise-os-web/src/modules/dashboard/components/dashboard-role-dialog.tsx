import { useForm } from "@tanstack/react-form";

import type { PermissionRole } from "@repo/contracts";
import { grantablePermissions } from "@repo/modules";

import { Alert } from "#/components/ui/alert";
import { Button } from "#/components/ui/button";
import { Dialog, DialogBody, DialogContent, DialogHeader, DialogTitle } from "#/components/ui/dialog";

import { useDashboardRoleActions } from "../hooks/use-dashboard-roles.ts";
import { useDashboardMe } from "../hooks/use-dashboard.ts";
import { DashboardRoleFormSchema } from "../schemas/dashboard-role-form.ts";
import { permissionLabel } from "../utils/dashboard-permissions.ts";
import { dashboardProblem } from "../utils/dashboard-problems.ts";
import { DashboardCheckboxField } from "./dashboard-checkbox-field.tsx";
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
  const saving = addRole.isPending || updateRole.isPending;
  const error = addRole.error ?? updateRole.error;
  const form = useForm({
    defaultValues: { name: role?.name ?? "", permissions: role?.permissions ?? [] },
    validators: { onSubmit: DashboardRoleFormSchema },
    onSubmit: ({ value }) => {
      if (role === undefined) addRole.mutate(value, { onSuccess: onClose });
      else updateRole.mutate({ roleId: role.id, body: value }, { onSuccess: onClose });
    },
  });
  return (
    <Dialog open onOpenChange={(open) => (open ? undefined : onClose())}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{role === undefined ? "Add permission role" : "Edit permission role"}</DialogTitle>
        </DialogHeader>
        <DialogBody>
          <form
            noValidate
            className="grid gap-5"
            onSubmit={(event) => {
              event.preventDefault();
              void form.handleSubmit();
            }}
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
                <fieldset className="grid gap-2">
                  <legend className="mb-2 text-sm font-medium">Permissions</legend>
                  {grantablePermissions(me?.modules ?? []).map((permission) => (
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
              )}
            </form.Field>
            {error === null ? null : <Alert>{dashboardProblem(error)}</Alert>}
            <Button type="submit" size="large" disabled={saving}>
              {saving ? "Please wait…" : "Save"}
            </Button>
          </form>
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}
