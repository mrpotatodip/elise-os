import { CircleCheck } from "lucide-react";
import { useSyncExternalStore } from "react";

import { Button } from "#/components/ui/button";

import type { DashboardToasts } from "../utils/dashboard-toasts.ts";

export type DashboardToastProps = { readonly toasts: DashboardToasts };

export function DashboardToast({ toasts }: DashboardToastProps) {
  const message = useSyncExternalStore(toasts.subscribe, toasts.read, toasts.read);
  const undo = message?.undo;
  return (
    <div aria-live="polite" className="pointer-events-none fixed bottom-6 right-6 z-[70]">
      {message === null ? null : (
        <div className="pointer-events-auto flex items-center gap-3 rounded-xl border bg-popover px-4 py-3 text-sm font-medium shadow-raised">
          <CircleCheck className="size-4 text-status-success" />
          {message.text}
          {undo === undefined ? null : (
            <Button
              size="compact"
              variant="secondary"
              onClick={() => {
                toasts.dismiss();
                undo();
              }}
            >
              Undo
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
