import type { RevokedTerminal, TerminalListItem } from "@repo/contracts";

import { Alert } from "#/components/ui/alert";
import { Button } from "#/components/ui/button";
import { Dialog, DialogBody, DialogContent, DialogHeader, DialogTitle } from "#/components/ui/dialog";

import { useDashboardTerminalActions } from "../hooks/use-dashboard-terminals.ts";
import { dashboardProblem } from "../utils/dashboard-problems.ts";

export type DashboardTerminalRevokeDialogProps = {
  readonly storeId: string;
  readonly terminal: TerminalListItem;
  readonly onClose: () => void;
};

export function DashboardTerminalRevokeDialog({ storeId, terminal, onClose }: DashboardTerminalRevokeDialogProps) {
  const { revokeTerminal } = useDashboardTerminalActions(storeId);
  return (
    <Dialog open onOpenChange={(open) => (open ? undefined : onClose())}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {revokeTerminal.data === undefined ? `Revoke terminal ${terminal.code}?` : `${terminal.code} revoked`}
          </DialogTitle>
        </DialogHeader>
        <DialogBody className="grid gap-4">
          {revokeTerminal.data === undefined ? (
            <>
              <p className="text-sm">
                The tablet stops working and cannot be restored.
                {terminal.status === "paired"
                  ? " Everyone who can sign in there needs a new staff PIN before they can sell again."
                  : " No tablet was paired, so no staff PIN changes."}
              </p>
              {revokeTerminal.error === null ? null : <Alert>{dashboardProblem(revokeTerminal.error)}</Alert>}
              <div className="flex justify-end gap-3">
                <Button variant="secondary" onClick={onClose}>
                  Cancel
                </Button>
                <Button disabled={revokeTerminal.isPending} onClick={() => revokeTerminal.mutate(terminal.id)}>
                  {revokeTerminal.isPending ? "Please wait…" : "Revoke"}
                </Button>
              </div>
            </>
          ) : (
            <>
              <ResetStaff terminal={revokeTerminal.data} />
              <Button size="large" onClick={onClose}>
                Done
              </Button>
            </>
          )}
        </DialogBody>
      </DialogContent>
    </Dialog>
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
