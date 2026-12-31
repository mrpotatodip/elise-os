import { useState } from "react";

import { RESOLVED_SYNC_ACTIONS_LIMIT, type SyncAction, type SyncActionQuery } from "@repo/contracts";

import { Badge } from "#/components/ui/badge";
import { Button } from "#/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "#/components/ui/card";
import { cn } from "#/lib/cn";

import { useDashboardMoney } from "../hooks/use-dashboard-money.ts";
import { useDashboardStoreDetail } from "../hooks/use-dashboard-shifts.ts";
import { useDashboardStore } from "../hooks/use-dashboard-store.ts";
import { useDashboardSyncActions } from "../hooks/use-dashboard-sync-actions.ts";
import { codeWords } from "../utils/dashboard-code-words.ts";
import { commandFacts } from "../utils/dashboard-command-facts.ts";
import { formatMoment } from "../utils/dashboard-moments.ts";
import { actionName, refusalText } from "../utils/dashboard-refusals.ts";
import { DashboardEmpty } from "./dashboard-empty.tsx";
import { DashboardLoadState } from "./dashboard-load-state.tsx";
import { DashboardNoStore } from "./dashboard-no-store.tsx";
import { DashboardPageHeader } from "./dashboard-page-header.tsx";
import { DashboardResolveDialog } from "./dashboard-resolve-dialog.tsx";

export type DashboardRefusedActionsProps = {
  readonly status: SyncActionQuery["status"];
  readonly onStatusChange: (status: SyncActionQuery["status"]) => void;
};

const TITLE = "Refused actions";

const countText = (count: number | undefined) => {
  if (count === undefined) return "";
  return count === RESOLVED_SYNC_ACTIONS_LIMIT ? ` ${count}+` : ` ${count}`;
};

export function DashboardRefusedActions(props: DashboardRefusedActionsProps) {
  const store = useDashboardStore();
  if (store === null) return <DashboardNoStore title={TITLE} hint="Pick a store to see its actions." />;
  return <StoreActions key={store.id} storeId={store.id} {...props} />;
}

function StoreActions({
  storeId,
  status,
  onStatusChange,
}: DashboardRefusedActionsProps & { readonly storeId: string }) {
  const store = useDashboardStoreDetail(storeId);
  const open = useDashboardSyncActions(storeId, "open");
  const resolved = useDashboardSyncActions(storeId, "resolved");
  const actions = status === "open" ? open : resolved;
  const [resolving, setResolving] = useState<SyncAction>();
  const tabs = [
    { value: "open", label: "To resolve", count: open.data?.length },
    { value: "resolved", label: "Resolved", count: resolved.data?.length },
  ] as const;

  return (
    <>
      <DashboardPageHeader title={TITLE} description="What a terminal sent that was refused, or recorded with a flag.">
        <div className="flex rounded-xl border bg-muted p-1">
          {tabs.map((tab) => (
            <button
              key={tab.value}
              type="button"
              aria-pressed={tab.value === status}
              className={cn(
                "rounded-lg px-4 py-1.5 text-sm font-medium tabular-nums focus-visible:outline-2 focus-visible:outline-ring",
                tab.value === status ? "bg-card shadow-card" : "text-muted-foreground hover:text-foreground",
              )}
              onClick={() => onStatusChange(tab.value)}
            >
              {tab.label}
              {countText(tab.count)}
            </button>
          ))}
        </div>
      </DashboardPageHeader>
      {actions.data === undefined || store.data === undefined ? (
        <DashboardLoadState
          error={actions.error ?? store.error}
          onRetry={() => void Promise.all([actions.refetch(), store.refetch()])}
        />
      ) : actions.data.length === 0 ? (
        <Card>
          <DashboardEmpty
            title={status === "open" ? "Nothing to resolve." : "Nothing resolved yet."}
            hint={
              status === "open"
                ? "A refused or flagged action from a terminal shows here."
                : "Actions you resolve are listed here."
            }
          />
        </Card>
      ) : (
        <ul className="grid gap-4">
          {actions.data.map((action) => (
            <li key={action.commandId}>
              <ActionCard action={action} timeZone={store.data.timezone} onResolve={() => setResolving(action)} />
            </li>
          ))}
        </ul>
      )}
      {status === "resolved" && actions.data?.length === RESOLVED_SYNC_ACTIONS_LIMIT ? (
        <p className="text-sm text-muted-foreground">
          The {RESOLVED_SYNC_ACTIONS_LIMIT} most recently resolved are shown.
        </p>
      ) : null}
      {resolving === undefined || store.data === undefined ? null : (
        <DashboardResolveDialog
          storeId={storeId}
          action={resolving}
          timeZone={store.data.timezone}
          onClose={() => setResolving(undefined)}
        />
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
  const money = useDashboardMoney();
  const { what, todo } = refusalText(action);
  const facts = commandFacts(action.command, money);
  return (
    <Card>
      <CardHeader className="flex-row flex-wrap items-start justify-between gap-3">
        <div className="grid gap-1.5">
          <CardTitle>{actionName(action.type)}</CardTitle>
          <CardDescription>
            {action.staffName ?? "Unknown staff member"} on terminal {action.terminalCode},{" "}
            {formatMoment(action.occurredAt, timeZone)}
          </CardDescription>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {action.code === null ? null : (
            <Badge status variant="destructive">
              Refused
            </Badge>
          )}
          {action.flags.map((flag) => (
            <Badge key={flag} status variant="warning">
              {codeWords(flag)}
            </Badge>
          ))}
          {resolution === null ? (
            <Button variant="outline" onClick={onResolve}>
              Resolve
            </Button>
          ) : null}
        </div>
      </CardHeader>
      <CardContent className="grid gap-4 text-sm">
        <p className="max-w-[72ch] leading-relaxed">
          {what} {resolution === null ? <span className="font-medium">{todo}</span> : null}
        </p>
        {facts.length === 0 ? null : (
          <dl className="flex flex-wrap gap-x-10 gap-y-2">
            {facts.map(([label, value]) => (
              <div key={label} className="grid gap-0.5">
                <dt className="text-xs text-muted-foreground">{label}</dt>
                <dd className="font-medium tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
        )}
        <details>
          <summary className="cursor-pointer text-xs text-muted-foreground">Technical details</summary>
          <pre className="mt-2 whitespace-pre-wrap break-all rounded-lg bg-muted p-3 text-xs">
            {JSON.stringify({ code: action.code, ...action.command }, null, 2)}
          </pre>
        </details>
        {resolution === null ? null : (
          <div className="grid gap-1 border-t pt-3">
            <p className="break-words">{resolution.note}</p>
            <p className="text-muted-foreground">
              Resolved by {resolution.resolvedByName}, {formatMoment(resolution.resolvedAt, timeZone)}
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
