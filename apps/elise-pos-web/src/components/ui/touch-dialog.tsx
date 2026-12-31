import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import type { ReactNode } from "react";

export type TouchDialogProps = {
  readonly title: string;
  readonly onClose: () => void;
  readonly children: ReactNode;
};

// -----
// The terminal's dialog, open while it is drawn. It has no small close button:
// its content gives a full-size way out.
// -----
export function TouchDialog({ title, onClose, children }: TouchDialogProps) {
  return (
    <DialogPrimitive.Root
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogPrimitive.Portal>
        <DialogPrimitive.Backdrop className="fixed inset-0 z-50 bg-overlay backdrop-blur-md" />
        <DialogPrimitive.Popup className="fixed top-1/2 left-1/2 z-50 flex max-h-[calc(100svh-3rem)] w-[calc(100vw-3rem)] max-w-md -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-2xl border bg-popover text-foreground shadow-raised outline-none">
          <div className="bg-muted/50 px-6 pt-5 pb-8">
            <DialogPrimitive.Title className="text-xl font-semibold tracking-tight">{title}</DialogPrimitive.Title>
          </div>
          <div className="relative -mt-4 min-h-0 flex-1 space-y-4 overflow-y-auto rounded-t-xl border-t bg-popover p-6">
            {children}
          </div>
        </DialogPrimitive.Popup>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
