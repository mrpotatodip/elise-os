import { useForm } from "@tanstack/react-form";

import type { TenantModuleListItem } from "@repo/contracts";

import { useDashboardTenantModuleActions } from "../hooks/use-dashboard-tenant-modules.ts";
import { DashboardModuleSwitchOnFormSchema } from "../schemas/dashboard-module-switch-form.ts";
import { DashboardFormDialog } from "./dashboard-form-dialog.tsx";
import { DashboardSelectField } from "./dashboard-select-field.tsx";

export type DashboardModuleSwitchDialogProps = {
  readonly tenant: TenantModuleListItem;
  readonly module: string;
  readonly on: boolean;
  readonly onClose: () => void;
};

export function DashboardModuleSwitchDialog({ tenant, module, on, onClose }: DashboardModuleSwitchDialogProps) {
  const { setModule } = useDashboardTenantModuleActions();
  const action = on ? "Switch on" : "Switch off";
  const form = useForm({
    defaultValues: { role: "" },
    validators: on ? { onSubmit: DashboardModuleSwitchOnFormSchema } : {},
    onSubmit: ({ value }) =>
      setModule.mutate(
        { tenantId: tenant.id, module, body: on ? { on, role: value.role } : { on } },
        { onSuccess: onClose },
      ),
  });
  return (
    <DashboardFormDialog
      title={`Switch ${module} ${on ? "on" : "off"} for ${tenant.name}?`}
      action={action}
      wide
      pending={setModule.isPending}
      error={setModule.error}
      onSubmit={() => void form.handleSubmit()}
      onClose={onClose}
    >
      {on ? (
        <form.Field name="role">
          {(field) => (
            <DashboardSelectField
              id="module-role"
              label="Permission role that receives the module's permissions"
              value={field.state.value}
              options={[
                { value: "", label: "Pick a role" },
                ...tenant.roles.map((role) => ({ value: role, label: role })),
              ]}
              message={field.state.meta.errors[0]?.message}
              onChange={field.handleChange}
            />
          )}
        </form.Field>
      ) : (
        <p className="text-sm">Its screens and features are hidden. The data is kept.</p>
      )}
    </DashboardFormDialog>
  );
}
