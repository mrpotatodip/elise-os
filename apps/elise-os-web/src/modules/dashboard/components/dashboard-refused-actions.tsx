import { useState } from "react";

import type { SyncAction, SyncActionQuery } from "@repo/contracts";

import { Badge } from "#/components/ui/badge";
import { Button } from "#/components/ui/button";
import { Card } from "#/components/ui/card";

import { useDashboardStoreDetail } from "../hooks/use-dashboard-shifts.ts";
import { useDashboardStore } from "../hooks/use-dashboard-store.ts";
import { useDashboardSyncActions } from "../hooks/use-dashboard-sync-actions.ts";
import { formatMoment } from "../utils/dashboard-moments.ts";
import { DashboardLoadState } from "./dashboard-load-state.tsx";
import { DashboardPageHeader } from "./dashboard-page-header.tsx";
import { DashboardResolveDialog } from "./dashboard-resolve-dialog.tsx";

export type DashboardRefusedActionsProps = {
  readonly status: SyncActionQuery["status"];
  readonly onStatusChange: (status: SyncActionQuery["status"]) => void;
};

const TITLE = "Refused actions";

const STATUSES = [
  ["open", "To resolve"],
  ["resolved", "Resolved"],
] as const;

// -----
// `order.add_line` reads "Order add line", `SHIFT_MISSING` reads "Shift
// missing": a code added later still reads as words.
// -----
const words = (code: string) => {
  const text = code.replaceAll(/[._]/g, " ").toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
};

export function DashboardRefusedActions(props: DashboardRefusedActionsProps) {
  const store = useDashboardStore();
  if (store === null) return <DashboardPageHeader title={TITLE} description="Pick a store to see its actions." />;
  return <StoreActions key={store.id} storeId={store.id} {...props} />;
}

function StoreActions({
  storeId,
  status,
  onStatusChange,
}: DashboardRefusedActionsProps & { readonly storeId: string }) {
  const store = useDashboardStoreDetail(storeId);
  const actions = useDashboardSyncActions(storeId, status);
  const [resolving, setResolving] = useState<string>();

  return (
    <>
      <DashboardPageHeader title={TITLE} description="What a terminal sent that was refused, or recorded with a flag.">
        {STATUSES.map(([value, label]) => (
          <Button
            key={value}
            size="compact"
            variant={value === status ? "primary" : "secondary"}
            aria-pressed={value === status}
            onClick={() => onStatusChange(value)}
          >
            {label}
          </Button>
        ))}
      </DashboardPageHeader>
      {actions.data === undefined || store.data === undefined ? (
        <DashboardLoadState
          error={actions.error ?? store.error}
          onRetry={() => void Promise.all([actions.refetch(), store.refetch()])}
        />
      ) : actions.data.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {status === "open" ? "Nothing to resolve." : "Nothing resolved yet."}
        </p>
      ) : (
        <ul className="grid gap-3">
          {actions.data.map((action) => (
            <li key={action.commandId}>
              <ActionCard
                action={action}
                timeZone={store.data.timezone}
                onResolve={() => setResolving(action.commandId)}
              />
            </li>
          ))}
        </ul>
      )}
      {status === "resolved" && actions.data?.length === 50 ? (
        <p className="text-sm text-muted-foreground">The 50 most recently resolved are shown.</p>
      ) : null}
      {resolving === undefined ? null : (
        <DashboardResolveDialog storeId={storeId} commandId={resolving} onClose={() => setResolving(undefined)} />
      )}
    </>
  );
}

type ActionCardProps = {
  readonly action: SyncAction;
  readonly timeZone: string;
  readonly onResolve: () => void;
};

function ActionCard({ action, timeZone, onResolve }: ActionCardProps) {
  const { resolution } = action;
  return (
    <Card className="grid gap-3 p-4 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold">{words(action.type)}</h2>
        <div className="flex flex-wrap gap-2">
          {action.code === null ? null : <Badge variant="destructive">Refused: {words(action.code)}</Badge>}
          {action.flags.map((flag) => (
            <Badge key={flag} variant="warning">
              {words(flag)}
            </Badge>
          ))}
        </div>
      </div>
      <p className="text-muted-foreground">
        {action.staffName ?? "Unknown staff member"} on terminal {action.terminalCode},{" "}
        {formatMoment(action.occurredAt, timeZone)}
      </p>
      <details>
        <summary className="cursor-pointer text-muted-foreground">What the terminal sent</summary>
        <pre className="mt-2 whitespace-pre-wrap break-all rounded-lg bg-muted p-3 text-xs">
          {JSON.stringify(action.command, null, 2)}
        </pre>
      </details>
      {resolution === null ? (
        <Button size="compact" variant="secondary" className="justify-self-start" onClick={onResolve}>
          Resolve
        </Button>
      ) : (
        <div className="grid gap-1 border-t pt-3">
          <p className="break-words">{resolution.note}</p>
          <p className="text-muted-foreground">
            Resolved by {resolution.resolvedByName}, {formatMoment(resolution.resolvedAt, timeZone)}
          </p>
        </div>
      )}
    </Card>
  );
}
