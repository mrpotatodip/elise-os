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
import { cn } from "#/lib/cn";

import { dashboardProblem } from "../utils/dashboard-problems.ts";

export type DashboardFormDialogProps = {
  readonly title: string;
  readonly description?: string;
  readonly action: string;
  readonly cancel?: string | null;
  readonly pending?: boolean;
  readonly error?: Error | null;
  readonly destructive?: boolean;
  readonly wide?: boolean;
  readonly keepOpen?: boolean;
  readonly onSubmit: () => void;
  readonly onClose: () => void;
  readonly children?: ReactNode;
};

// -----
// `keepOpen` is for an answer shown once, such as a pairing code: a stray click
// outside or Escape must not lose it.
// -----
export function DashboardFormDialog(props: DashboardFormDialogProps) {
  const { title, description, action, cancel = "Cancel", pending = false, error = null, children } = props;
  const { destructive = false, wide = false, keepOpen = false, onSubmit, onClose } = props;
  const hasBody = Boolean(children) || error !== null;
  return (
    <Dialog
      open
      disablePointerDismissal={keepOpen}
      onOpenChange={(open, details) => {
        if (open) return;
        if (keepOpen && details.reason === "escape-key") details.cancel();
        else onClose();
      }}
    >
      <DialogContent className={wide ? "max-w-[40rem]" : "max-w-[30rem]"}>
        <DialogHeader className={cn(!hasBody && "pb-5")}>
          <DialogTitle>{title}</DialogTitle>
          {description === undefined ? null : <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        <form
          noValidate
          className="flex min-h-0 flex-1 flex-col"
          onSubmit={(event) => {
            event.preventDefault();
            onSubmit();
          }}
        >
          {hasBody ? (
            <DialogBody className="grid content-start gap-5">
              {children}
              {error === null ? null : <Alert>{dashboardProblem(error)}</Alert>}
            </DialogBody>
          ) : null}
          <DialogFooter>
            {cancel === null ? null : (
              <Button type="button" variant="ghost" size="compact" onClick={onClose}>
                {cancel}
              </Button>
            )}
            <Button type="submit" size="compact" variant={destructive ? "destructive" : "primary"} disabled={pending}>
              {pending ? "Please wait…" : action}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
