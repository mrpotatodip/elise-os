import type { ReactNode } from "react";

import { Alert } from "#/components/ui/alert";
import { Button } from "#/components/ui/button";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "#/components/ui/dialog";

import { dashboardProblem } from "../utils/dashboard-problems.ts";

export type DashboardStaffDialogProps = {
  readonly title: string;
  readonly description: string;
  readonly action: string;
  readonly cancel?: string;
  readonly pending: boolean;
  readonly error: Error | null;
  readonly onSubmit: () => void;
  readonly onClose: () => void;
  readonly children?: ReactNode;
};

export function DashboardStaffDialog(props: DashboardStaffDialogProps) {
  const { title, description, action, cancel = "Cancel", pending, error, onSubmit, onClose, children } = props;
  return (
    <Dialog open onOpenChange={(open) => (open ? undefined : onClose())}>
      <DialogContent className="max-w-[30rem]">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <form
          noValidate
          className="flex min-h-0 flex-1 flex-col"
          onSubmit={(event) => {
            event.preventDefault();
            onSubmit();
          }}
        >
          <DialogBody className="grid gap-5">
            {children}
            {error === null ? null : <Alert>{dashboardProblem(error)}</Alert>}
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="ghost" size="compact" onClick={onClose}>
              {cancel}
            </Button>
            <Button type="submit" size="compact" disabled={pending}>
              {pending ? "Please wait…" : action}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
