import { useForm } from "@tanstack/react-form";
import { Link } from "@tanstack/react-router";

import { Alert } from "#/components/ui/alert";
import { Badge } from "#/components/ui/badge";
import { Button } from "#/components/ui/button";
import { Card } from "#/components/ui/card";

import { useDashboardCustomerActions } from "../hooks/use-dashboard-customer-actions.ts";
import { useDashboardCustomerGroups } from "../hooks/use-dashboard-customers.ts";
import { useDashboardMay } from "../hooks/use-dashboard.ts";
import { DashboardCustomerGroupFormSchema } from "../schemas/dashboard-customer-forms.ts";
import { dashboardProblem } from "../utils/dashboard-problems.ts";
import { DashboardLoadState } from "./dashboard-load-state.tsx";
import { DashboardPageHeader } from "./dashboard-page-header.tsx";
import { DashboardTextField } from "./dashboard-text-field.tsx";

export function DashboardCustomerGroups() {
  const groups = useDashboardCustomerGroups();
  const mayManage = useDashboardMay("customer.manage");
  const { makeDefaultGroup } = useDashboardCustomerActions();

  return (
    <>
      <Link to="/dashboard/customers" className="text-sm text-muted-foreground underline-offset-4 hover:underline">
        Back to customers
      </Link>
      <DashboardPageHeader
        title="Customer groups"
        description="Prices can depend on a group. A customer with none takes the default."
      />
      {makeDefaultGroup.error === null ? null : <Alert>{dashboardProblem(makeDefaultGroup.error)}</Alert>}
      <Card>
        {groups.data === undefined ? (
          <DashboardLoadState error={groups.error} onRetry={() => void groups.refetch()} />
        ) : groups.data.length === 0 ? (
          <p className="px-5 py-4 text-sm text-muted-foreground">No groups yet.</p>
        ) : (
          <ul className="divide-y text-sm">
            {groups.data.map((group) => (
              <li key={group.id} className="flex items-center justify-between gap-3 px-5 py-3">
                <span>
                  {group.name} <span className="text-muted-foreground">{group.key}</span>
                </span>
                {group.isDefault ? <Badge>Default</Badge> : null}
                {!group.isDefault && mayManage ? (
                  <Button
                    size="compact"
                    variant="ghost"
                    disabled={makeDefaultGroup.isPending}
                    onClick={() => makeDefaultGroup.mutate(group.id)}
                  >
                    Make default
                  </Button>
                ) : null}
              </li>
            ))}
          </ul>
        )}
        {mayManage ? <AddGroup /> : null}
      </Card>
    </>
  );
}

function AddGroup() {
  const { addGroup } = useDashboardCustomerActions();
  const form = useForm({
    defaultValues: { name: "", key: "" },
    validators: { onSubmit: DashboardCustomerGroupFormSchema },
    onSubmit: ({ value, formApi }) =>
      addGroup.mutate({ ...value, isDefault: false }, { onSuccess: () => formApi.reset() }),
  });
  return (
    <form
      noValidate
      className="grid gap-4 border-t p-5"
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
    >
      {(["name", "key"] as const).map((name) => (
        <form.Field key={name} name={name}>
          {(field) => (
            <DashboardTextField
              id={`customer-group-${name}`}
              label={name === "name" ? "New group" : "Key"}
              value={field.state.value}
              message={field.state.meta.errors[0]?.message}
              onChange={field.handleChange}
            />
          )}
        </form.Field>
      ))}
      {addGroup.error === null ? null : <Alert>{dashboardProblem(addGroup.error)}</Alert>}
      <Button type="submit" size="compact" className="justify-self-start" disabled={addGroup.isPending}>
        Add group
      </Button>
    </form>
  );
}
