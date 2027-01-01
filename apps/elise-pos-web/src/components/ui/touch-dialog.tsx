import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import type { ReactNode } from "react";

import { cn } from "#/lib/cn";

export type TouchDialogProps = {
  readonly title: string;
  readonly onClose: () => void;
  // -----
  // Room for two columns on a landscape screen.
  // -----
  readonly wide?: boolean;
  readonly children: ReactNode;
};

// -----
// The terminal's dialog, open while it is drawn. It has no small close button:
// its content gives a full-size way out. It sits high, clear of the keyboard.
// -----
export function TouchDialog({ title, onClose, wide = false, children }: TouchDialogProps) {
  return (
    <DialogPrimitive.Root
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogPrimitive.Portal>
        <DialogPrimitive.Backdrop className="fixed inset-0 z-50 bg-overlay backdrop-blur-[2px]" />
        <DialogPrimitive.Popup
          className={cn(
            "fixed top-[8svh] left-1/2 z-50 flex max-h-[84svh] w-[calc(100vw-3rem)] max-w-md -translate-x-1/2 flex-col overflow-hidden rounded-2xl border bg-popover text-foreground shadow-raised outline-none",
            wide && "landscape:max-w-3xl",
          )}
        >
          <DialogPrimitive.Title className="px-6 pt-6 text-xl font-semibold tracking-tight">
            {title}
          </DialogPrimitive.Title>
          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-6 pt-3 pb-6">{children}</div>
        </DialogPrimitive.Popup>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
