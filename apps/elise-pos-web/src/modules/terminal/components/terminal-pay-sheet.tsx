import { Banknote } from "lucide-react";
import { type ReactNode, useState } from "react";

import { Button } from "#/components/ui/button";
import { TouchDialog } from "#/components/ui/touch-dialog";

import { formatAmount } from "../utils/terminal-money.ts";

export type TerminalPaySheetProps = {
  readonly due: number;
  readonly onClose: () => void;
  readonly children: ReactNode;
};

// -----
// Pay opens the payment in a sheet of its own, where nothing else can be tapped.
// -----
export function TerminalPaySheet({ due, onClose, children }: TerminalPaySheetProps) {
  const [open, setOpen] = useState(false);
  const close = () => {
    setOpen(false);
    onClose();
  };
  return (
    <>
      <Button className="min-h-14 w-full text-lg font-semibold" onClick={() => setOpen(true)}>
        <Banknote aria-hidden className="size-5" />
        Pay
      </Button>
      {!open ? null : (
        <TouchDialog title={`Pay ${formatAmount(due)}`} wide onClose={close}>
          {children}
          <Button variant="ghost" className="w-full" onClick={close}>
            Cancel
          </Button>
        </TouchDialog>
      )}
    </>
  );
}
