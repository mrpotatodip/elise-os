import { useForm } from "@tanstack/react-form";
import { Link } from "@tanstack/react-router";

import { Alert } from "#/components/ui/alert";
import { Button } from "#/components/ui/button";
import { Card } from "#/components/ui/card";

import { useDashboardPriceActions } from "../hooks/use-dashboard-price-actions.ts";
import { useDashboardChannels } from "../hooks/use-dashboard-prices.ts";
import { useDashboardMay } from "../hooks/use-dashboard.ts";
import { DashboardChannelFormSchema } from "../schemas/dashboard-price-forms.ts";
import { dashboardProblem } from "../utils/dashboard-problems.ts";
import { DashboardLoadState } from "./dashboard-load-state.tsx";
import { DashboardPageHeader } from "./dashboard-page-header.tsx";
import { DashboardTextField } from "./dashboard-text-field.tsx";

export function DashboardChannels() {
  const channels = useDashboardChannels();
  const mayEdit = useDashboardMay("price.manage");
  return (
    <>
      <Link to="/dashboard/price-lists" className="text-sm text-muted-foreground underline-offset-4 hover:underline">
        Back to price lists
      </Link>
      <DashboardPageHeader title="Channels" description="How something is sold, which a price can depend on." />
      <Card>
        {channels.data === undefined ? (
          <DashboardLoadState error={channels.error} onRetry={() => void channels.refetch()} />
        ) : (
          <ul className="divide-y text-sm">
            {channels.data.map((channel) => (
              <li key={channel.id} className="flex justify-between gap-3 px-5 py-3">
                {channel.name}
                <span className="text-muted-foreground">{channel.key}</span>
              </li>
            ))}
          </ul>
        )}
        {mayEdit ? <AddChannel /> : null}
      </Card>
    </>
  );
}

function AddChannel() {
  const { addChannel } = useDashboardPriceActions();
  const form = useForm({
    defaultValues: { name: "", key: "" },
    validators: { onSubmit: DashboardChannelFormSchema },
    onSubmit: ({ value, formApi }) => addChannel.mutate(value, { onSuccess: () => formApi.reset() }),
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
              id={`channel-${name}`}
              label={name === "name" ? "New channel" : "Key"}
              value={field.state.value}
              message={field.state.meta.errors[0]?.message}
              onChange={field.handleChange}
            />
          )}
        </form.Field>
      ))}
      {addChannel.error === null ? null : <Alert>{dashboardProblem(addChannel.error)}</Alert>}
      <Button type="submit" size="compact" className="justify-self-start" disabled={addChannel.isPending}>
        Add channel
      </Button>
    </form>
  );
}
