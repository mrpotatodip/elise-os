import { DashboardFormDialog } from "./dashboard-form-dialog.tsx";

export type DashboardConfirmDialogProps = {
  readonly title: string;
  readonly description: string;
  readonly action: string;
  readonly pending: boolean;
  readonly error: Error | null;
  readonly destructive?: boolean;
  readonly onConfirm: () => void;
  readonly onClose: () => void;
};

export function DashboardConfirmDialog({ onConfirm, destructive = true, ...props }: DashboardConfirmDialogProps) {
  return <DashboardFormDialog {...props} destructive={destructive} onSubmit={onConfirm} />;
}
