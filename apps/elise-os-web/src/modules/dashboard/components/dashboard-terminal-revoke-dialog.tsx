import type { RevokedTerminal, StoreListItem, TerminalListItem } from "@repo/contracts";

import { useDashboardTerminalActions } from "../hooks/use-dashboard-terminals.ts";
import { DashboardConfirmDialog } from "./dashboard-confirm-dialog.tsx";
import { DashboardFormDialog } from "./dashboard-form-dialog.tsx";

export type DashboardTerminalRevokeDialogProps = {
  readonly store: StoreListItem;
  readonly terminal: TerminalListItem;
  readonly onClose: () => void;
};

export function DashboardTerminalRevokeDialog({ store, terminal, onClose }: DashboardTerminalRevokeDialogProps) {
  const { revokeTerminal } = useDashboardTerminalActions(store.id);
  const revoked = revokeTerminal.data;
  if (revoked !== undefined) {
    return (
      <DashboardFormDialog
        title={`${terminal.code} revoked`}
        action="Done"
        cancel={null}
        keepOpen
        onSubmit={onClose}
        onClose={onClose}
      >
        <ResetStaff terminal={revoked} />
      </DashboardFormDialog>
    );
  }
  const description =
    terminal.status === "paired"
      ? `The tablet at ${store.name} stops working and cannot be restored. Everyone who can sign in there needs a new staff PIN before they can sell again.`
      : `Terminal ${terminal.code} is removed and cannot be restored. No tablet was paired, so no staff PIN changes.`;
  return (
    <DashboardConfirmDialog
      title={`Revoke terminal ${terminal.code}?`}
      description={description}
      action="Revoke terminal"
      pending={revokeTerminal.isPending}
      error={revokeTerminal.error}
      onConfirm={() => revokeTerminal.mutate(terminal.id)}
      onClose={onClose}
    />
  );
}

function ResetStaff({ terminal }: { readonly terminal: RevokedTerminal }) {
  const count = terminal.pinResetStaffIds.length;
  if (count === 0) return <p className="text-sm">No staff PIN was reset.</p>;
  return (
    <div className="grid gap-2 text-sm">
      <p>Set a new staff PIN for these {count} staff:</p>
      <ul className="list-disc pl-5">
        {terminal.pinResetStaff?.map((staff) => (
          <li key={staff.id}>{staff.name}</li>
        ))}
      </ul>
    </div>
  );
}
