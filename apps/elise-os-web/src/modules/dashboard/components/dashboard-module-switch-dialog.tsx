import { useForm } from "@tanstack/react-form";

import type { TenantModulesListItem } from "@repo/contracts";

import { Alert } from "#/components/ui/alert";
import { Button } from "#/components/ui/button";
import { Dialog, DialogBody, DialogContent, DialogHeader, DialogTitle } from "#/components/ui/dialog";

import { useDashboardTenantModuleActions } from "../hooks/use-dashboard-tenant-modules.ts";
import { DashboardModuleSwitchOnFormSchema } from "../schemas/dashboard-module-switch-form.ts";
import { dashboardProblem } from "../utils/dashboard-problems.ts";
import { DashboardSelectField } from "./dashboard-select-field.tsx";

export type DashboardModuleSwitchDialogProps = {
  readonly tenant: TenantModulesListItem;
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
    <Dialog open onOpenChange={(open) => (open ? undefined : onClose())}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            Switch {module} {on ? "on" : "off"} for {tenant.name}?
          </DialogTitle>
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
            {setModule.error === null ? null : <Alert>{dashboardProblem(setModule.error)}</Alert>}
            <div className="flex justify-end gap-3">
              <Button variant="secondary" onClick={onClose}>
                Cancel
              </Button>
              <Button type="submit" disabled={setModule.isPending}>
                {setModule.isPending ? "Please wait…" : action}
              </Button>
            </div>
          </form>
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}
